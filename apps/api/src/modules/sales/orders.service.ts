import { Inject, Injectable } from '@nestjs/common';
import type { CreateOrderInput, OrderDto } from '@meurole/contracts';
import { eventSessions, lots, newId, orderItems, orders, users } from '@meurole/db';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { userContext } from '../../platform/auth/request-context.js';
import { ENV } from '../../platform/config/config.module.js';
import type { Env } from '../../platform/config/env.js';
import { DbService, type DbTransaction } from '../../platform/db/db.service.js';
import {
  conflict,
  forbidden,
  notFound,
  unprocessable,
} from '../../platform/errors/domain-error.js';
import { recordDomainEvent } from '../../platform/outbox/outbox.js';
import { DataProtectionService } from '../../platform/security/data-protection.service.js';
import { loadEventTree, type EventTree, type LotRow } from '../catalog/event-tree.js';
import { selectCurrentLot } from '../catalog/lot-selection.js';
import { normalizeAccessCode } from '../catalog/sales-windows.service.js';
import { IdentityService } from '../identity/identity.service.js';
import {
  findCurrentMembership,
  membershipMonthOf,
  type CurrentMembership,
} from '../membership/membership-lookup.js';
import { AdmissionTokens } from '../waiting-room/admission-token.js';
import { loadOrderViews } from './order-views.js';
import {
  defaultHalfPriceQuota,
  feeDiscountOrderOf,
  fullFeeOf,
  isBirthdayMonth,
  memberFeeOf,
  serviceFeeOf,
  unitPriceOf,
  type ChargedFee,
} from './pricing.js';
import {
  ALL_SUBJECTS,
  consumeAccessCode,
  isOnAccessList,
  QUOTA_SCOPES,
  releaseReservation,
  reserveLotStock,
  reserveQuota,
  UNLIMITED,
} from './reservations.js';
import { StockGate } from './stock-gate.js';

interface GateTake {
  lotId: string;
  amount: number;
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly db: DbService,
    private readonly stockGate: StockGate,
    private readonly dataProtection: DataProtectionService,
    private readonly admissionTokens: AdmissionTokens,
    private readonly identity: IdentityService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  // Checkout: valida regras, segura estoque e cotas e cria o pedido aguardando pagamento,
  // tudo numa transação curta. Qualquer falha desfaz tudo.
  async create(
    user: AuthUser,
    input: CreateOrderInput,
    admissionToken: string | undefined,
  ): Promise<OrderDto> {
    const gateTakes: GateTake[] = [];
    const lotsWithoutGate = new Set<string>();
    try {
      const orderId = await this.db.transaction(userContext(user), (transaction) =>
        this.reserveAndCreate(transaction, user, input, admissionToken, gateTakes, lotsWithoutGate),
      );
      await this.seedGate(user, lotsWithoutGate);
      return this.get(user, orderId);
    } catch (error) {
      await Promise.all(gateTakes.map((take) => this.stockGate.giveBack(take.lotId, take.amount)));
      throw error;
    }
  }

  async get(user: AuthUser, orderId: string): Promise<OrderDto> {
    const [order] = await this.db.transaction(userContext(user), (transaction) =>
      loadOrderViews(transaction, [orderId]),
    );
    if (!order) throw notFound('order_not_found', 'Pedido não encontrado.');
    return order;
  }

  async listMine(user: AuthUser): Promise<OrderDto[]> {
    return this.db.transaction(userContext(user), async (transaction) => {
      const rows = await transaction
        .select({ id: orders.id })
        .from(orders)
        .where(eq(orders.userId, user.id))
        .orderBy(desc(orders.createdAt))
        .limit(50);
      return loadOrderViews(
        transaction,
        rows.map((row) => row.id),
      );
    });
  }

  async cancel(user: AuthUser, orderId: string): Promise<OrderDto> {
    const released = await this.db.transaction(userContext(user), async (transaction) => {
      const [order] = await transaction
        .select()
        .from(orders)
        .where(and(eq(orders.id, orderId), eq(orders.userId, user.id)))
        .for('update');
      if (!order) throw notFound('order_not_found', 'Pedido não encontrado.');
      if (order.status !== 'awaiting_payment') {
        throw unprocessable(
          'order_not_cancelable',
          'Só pedidos aguardando pagamento podem ser cancelados.',
        );
      }
      await transaction
        .update(orders)
        .set({ status: 'canceled', closedAt: new Date() })
        .where(eq(orders.id, orderId));
      const releasedByLot = await releaseReservation(transaction, order);
      await recordDomainEvent(transaction, {
        type: 'OrderCanceled',
        aggregate: 'order',
        aggregateId: orderId,
        payload: { orderId },
      });
      return releasedByLot;
    });
    await Promise.all(
      [...released].map(([lotId, quantity]) => this.stockGate.giveBack(lotId, quantity)),
    );
    return this.get(user, orderId);
  }

  private async reserveAndCreate(
    transaction: DbTransaction,
    user: AuthUser,
    input: CreateOrderInput,
    admissionToken: string | undefined,
    gateTakes: GateTake[],
    lotsWithoutGate: Set<string>,
  ): Promise<string> {
    const now = new Date();
    const [buyer] = await transaction.select().from(users).where(eq(users.id, user.id));
    if (!buyer?.fullName || !buyer.cpfHash) {
      throw unprocessable('profile_incomplete', 'Complete o perfil (nome e CPF) antes de comprar.');
    }
    await this.identity.assertLegalAcceptance(transaction, user.id);
    const membership = await findCurrentMembership(transaction, user.id);

    const [session] = await transaction
      .select()
      .from(eventSessions)
      .where(eq(eventSessions.id, input.sessionId));
    const tree = session
      ? await loadEventTree(transaction, session.eventId, { includeAccessCounts: false })
      : undefined;
    if (!session || !tree || tree.event.status !== 'published') {
      throw notFound('session_not_found', 'Sessão não encontrada.');
    }
    if (session.status !== 'scheduled' || session.startsAt <= now) {
      throw unprocessable('session_not_on_sale', 'Esta sessão não está à venda.');
    }

    const salesWindow = tree.salesWindows.find(
      (candidate) => candidate.id === input.salesWindowId && candidate.sessionId === session.id,
    );
    if (!salesWindow) throw notFound('sales_window_not_found', 'Janela de venda não encontrada.');
    if (now < salesWindow.startsAt || now >= salesWindow.endsAt) {
      throw unprocessable('sales_window_closed', 'As vendas desta janela não estão abertas.');
    }

    if (
      session.queueMode === 'always' &&
      !(await this.admissionTokens.isValid(admissionToken, user.id, session.id))
    ) {
      throw forbidden('admission_required', 'Entre na fila e aguarde sua vez para comprar.');
    }
    // A assinatura é verificada aqui, na criação; pedido já criado segue até o pagamento.
    const membersWindow = salesWindow.kind === 'members';
    if (membersWindow && !membership) {
      throw forbidden(
        'membership_required',
        'Esta pré-venda é exclusiva para membros do Clube Rolezeiro.',
      );
    }

    const quantityByTicketType = this.validateTickets(
      tree,
      session.id,
      salesWindow.id,
      input,
      tree.event.requiresNominalTickets || membersWindow,
    );
    const ticketCount = input.tickets.length;
    const halfPriceCount = input.tickets.filter((ticket) => ticket.priceVariant === 'half').length;

    let accessCodeId: string | null = null;
    if (salesWindow.kind === 'code') {
      if (!input.accessCode)
        throw unprocessable('access_code_required', 'Informe o código de acesso.');
      const codeHash = this.dataProtection.hash(normalizeAccessCode(input.accessCode));
      accessCodeId = await consumeAccessCode(transaction, salesWindow.id, codeHash);
      if (!accessCodeId) {
        throw unprocessable('invalid_access_code', 'Código de acesso inválido ou esgotado.');
      }
    }
    if (salesWindow.kind === 'list') {
      const identifierHashes = [buyer.cpfHash, this.dataProtection.hash(buyer.email.toLowerCase())];
      if (!(await isOnAccessList(transaction, salesWindow.id, identifierHashes))) {
        throw forbidden('not_on_access_list', 'Você não está na lista desta pré-venda.');
      }
    }

    const event = tree.event;
    if (
      !(await reserveQuota(
        transaction,
        QUOTA_SCOPES.eventCpf,
        event.id,
        buyer.cpfHash,
        ticketCount,
        event.maxTicketsPerCpf ?? UNLIMITED,
      ))
    ) {
      throw conflict(
        'cpf_limit_exceeded',
        `Limite de ${event.maxTicketsPerCpf} ingressos por CPF neste evento.`,
      );
    }
    // Na pré-venda de membros vale o menor entre o limite da janela e o do plano.
    const windowLimit =
      membersWindow && membership
        ? Math.min(
            salesWindow.maxTicketsPerUser ?? UNLIMITED,
            membership.plan.membersWindowTicketLimit,
          )
        : (salesWindow.maxTicketsPerUser ?? UNLIMITED);
    if (
      !(await reserveQuota(
        transaction,
        QUOTA_SCOPES.windowUser,
        salesWindow.id,
        user.id,
        ticketCount,
        windowLimit,
      ))
    ) {
      throw conflict(
        'window_limit_exceeded',
        `Limite de ${windowLimit} ingressos por pessoa nesta janela.`,
      );
    }
    if (halfPriceCount > 0) {
      const sessionCapacity = tree.lots
        .filter((lot) => lot.sessionId === session.id)
        .reduce((total, lot) => total + lot.quantity, 0);
      const halfPriceQuota = session.halfPriceQuota ?? defaultHalfPriceQuota(sessionCapacity);
      if (
        !(await reserveQuota(
          transaction,
          QUOTA_SCOPES.sessionHalf,
          session.id,
          ALL_SUBJECTS,
          halfPriceCount,
          halfPriceQuota,
        ))
      ) {
        throw conflict('half_price_sold_out', 'A cota de meia-entrada desta sessão esgotou.');
      }
    }

    const lotByTicketType = new Map<string, LotRow>();
    for (const [ticketTypeId, quantity] of quantityByTicketType) {
      const lot = await this.reserveStock(
        transaction,
        tree.lots.filter((candidate) => candidate.ticketTypeId === ticketTypeId),
        quantity,
        now,
        gateTakes,
        lotsWithoutGate,
      );
      if (!lot) {
        const ticketType = tree.ticketTypes.find((candidate) => candidate.id === ticketTypeId);
        throw conflict('sold_out', `Ingressos de "${ticketType?.name}" esgotados.`, {
          ticketTypeId,
        });
      }
      lotByTicketType.set(ticketTypeId, lot);
    }

    const fee = {
      basisPoints: event.serviceFeeBasisPoints,
      fixedCents: event.serviceFeeFixedCents,
    };
    const unitPricesCents = input.tickets.map((ticket) =>
      unitPriceOf(lotByTicketType.get(ticket.ticketTypeId)!, ticket.priceVariant),
    );
    const chargedFees = await this.memberFeesOf(
      transaction,
      membership,
      buyer.birthDate,
      unitPricesCents.map((unitPriceCents) => serviceFeeOf(unitPriceCents, fee)),
      now,
    );
    const orderId = newId();
    const itemValues = input.tickets.map((ticket, index) => {
      const lot = lotByTicketType.get(ticket.ticketTypeId)!;
      const ticketType = tree.ticketTypes.find(
        (candidate) => candidate.id === ticket.ticketTypeId,
      )!;
      const unitPriceCents = unitPricesCents[index]!;
      const chargedFee = chargedFees[index]!;
      return {
        id: newId(),
        orderId,
        organizationId: event.organizationId,
        userId: user.id,
        ticketTypeId: ticket.ticketTypeId,
        lotId: lot.id,
        ticketTypeName: ticketType.name,
        lotName: lot.name,
        priceVariant: ticket.priceVariant,
        unitPriceCents,
        feeCents: chargedFee.feeCents,
        feeDiscountCents: chargedFee.feeDiscountCents,
        feeDiscountKind: chargedFee.feeDiscountKind,
        holderName: ticket.holder?.name ?? null,
        holderCpfHash: ticket.holder ? this.dataProtection.hash(ticket.holder.cpf) : null,
        holderCpfLastDigits: ticket.holder ? ticket.holder.cpf.slice(-4) : null,
      };
    });
    const subtotalCents = itemValues.reduce((total, item) => total + item.unitPriceCents, 0);
    const feesCents = itemValues.reduce((total, item) => total + item.feeCents, 0);
    const usedMembership =
      membership && (membersWindow || itemValues.some((item) => item.feeDiscountKind !== null))
        ? membership.membershipId
        : null;

    await transaction.insert(orders).values({
      id: orderId,
      organizationId: event.organizationId,
      userId: user.id,
      eventId: event.id,
      sessionId: session.id,
      salesWindowId: salesWindow.id,
      accessCodeId,
      membershipId: usedMembership,
      buyerCpfHash: buyer.cpfHash,
      subtotalCents,
      feesCents,
      totalCents: subtotalCents + feesCents,
      expiresAt: new Date(now.getTime() + this.env.ORDER_RESERVATION_SECONDS * 1000),
      // O mês do teto de desconto devolvido na expiração sai daqui; precisa ser o mesmo da reserva.
      createdAt: now,
    });
    await transaction.insert(orderItems).values(itemValues);
    return orderId;
  }

  private validateTickets(
    tree: EventTree,
    sessionId: string,
    salesWindowId: string,
    input: CreateOrderInput,
    holderRequired: boolean,
  ): Map<string, number> {
    const allowedTicketTypeIds = new Set(tree.ticketTypeIdsBySalesWindow.get(salesWindowId) ?? []);
    const quantityByTicketType = new Map<string, number>();
    for (const ticket of input.tickets) {
      const ticketType = tree.ticketTypes.find(
        (candidate) =>
          candidate.id === ticket.ticketTypeId &&
          candidate.sessionId === sessionId &&
          candidate.status === 'active',
      );
      if (!ticketType || !allowedTicketTypeIds.has(ticketType.id)) {
        throw unprocessable(
          'ticket_type_unavailable',
          'Tipo de ingresso indisponível nesta janela.',
          {
            ticketTypeId: ticket.ticketTypeId,
          },
        );
      }
      if (ticket.priceVariant === 'half' && !ticketType.halfPriceEnabled) {
        throw unprocessable('half_price_unavailable', `"${ticketType.name}" não tem meia-entrada.`);
      }
      if (holderRequired && !ticket.holder) {
        throw unprocessable(
          'holder_required',
          tree.event.requiresNominalTickets
            ? 'Este evento exige nome e CPF em cada ingresso.'
            : 'Na pré-venda de membros, cada ingresso exige nome e CPF do portador.',
        );
      }
      const quantity = (quantityByTicketType.get(ticketType.id) ?? 0) + 1;
      if (quantity > ticketType.maxPerOrder) {
        throw unprocessable(
          'max_per_order_exceeded',
          `Máximo de ${ticketType.maxPerOrder} ingressos de "${ticketType.name}" por pedido.`,
        );
      }
      quantityByTicketType.set(ticketType.id, quantity);
    }
    return quantityByTicketType;
  }

  // Desconto do clube na taxa. No mês do aniversário, o primeiro pedido com taxa sai com taxa zero
  // e não gasta o teto mensal. Fora disso, cada ingresso com taxa reserva uma unidade do teto do
  // mês dentro desta transação (dois pedidos simultâneos não estouram o teto); o que não couber
  // recebe o desconto reduzido do plano.
  private async memberFeesOf(
    transaction: DbTransaction,
    membership: CurrentMembership | null,
    birthDate: string | null,
    feesCents: number[],
    now: Date,
  ): Promise<ChargedFee[]> {
    const chargedFees = feesCents.map(fullFeeOf);
    const discountOrder = feeDiscountOrderOf(feesCents);
    if (!membership || discountOrder.length === 0) return chargedFees;
    const { membershipId, plan } = membership;
    const month = membershipMonthOf(now);

    if (
      isBirthdayMonth(birthDate, month) &&
      (await reserveQuota(
        transaction,
        QUOTA_SCOPES.memberBirthday,
        membershipId,
        month.slice(0, 4),
        1,
        1,
      ))
    ) {
      for (const index of discountOrder) {
        chargedFees[index] = memberFeeOf(feesCents[index]!, 'member_birthday', plan);
      }
      return chargedFees;
    }

    let withinMonthlyCap = true;
    for (const index of discountOrder) {
      withinMonthlyCap =
        withinMonthlyCap &&
        (await reserveQuota(
          transaction,
          QUOTA_SCOPES.memberFeeMonth,
          membershipId,
          month,
          1,
          plan.feeDiscountMonthlyTickets,
        ));
      chargedFees[index] = memberFeeOf(
        feesCents[index]!,
        withinMonthlyCap ? 'member_month' : 'member_overflow',
        plan,
      );
    }
    return chargedFees;
  }

  // Tenta o lote vigente; se ele esgotar no meio do caminho (concorrência), vira para o próximo.
  private async reserveStock(
    transaction: DbTransaction,
    candidateLots: LotRow[],
    quantity: number,
    now: Date,
    gateTakes: GateTake[],
    lotsWithoutGate: Set<string>,
  ): Promise<LotRow | undefined> {
    const triedLotIds = new Set<string>();
    for (;;) {
      const lot = selectCurrentLot(
        candidateLots.filter((candidate) => !triedLotIds.has(candidate.id)),
        now,
        quantity,
      );
      if (!lot) return undefined;
      triedLotIds.add(lot.id);

      const decision = await this.stockGate.take(lot.id, quantity);
      if (decision === 'sold_out') continue;
      if (decision === 'unknown') lotsWithoutGate.add(lot.id);
      else gateTakes.push({ lotId: lot.id, amount: quantity });

      if (await reserveLotStock(transaction, lot.id, quantity)) return lot;

      if (decision === 'taken') {
        gateTakes.pop();
        await this.stockGate.giveBack(lot.id, quantity);
      }
    }
  }

  private async seedGate(user: AuthUser, lotIds: Set<string>): Promise<void> {
    if (lotIds.size === 0) return;
    const rows = await this.db.transaction(userContext(user), (transaction) =>
      transaction
        .select({
          id: lots.id,
          remaining: sql<number>`${lots.quantity} - ${lots.held} - ${lots.sold}`,
        })
        .from(lots)
        .where(inArray(lots.id, [...lotIds])),
    );
    await this.stockGate.seed(new Map(rows.map((row) => [row.id, Number(row.remaining)])));
  }
}
