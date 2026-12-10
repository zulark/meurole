import { Injectable } from '@nestjs/common';
import type {
  CreateRefundInput,
  RefundDto,
  RefundQuoteDto,
  RefundStatus,
} from '@meurole/contracts';
import {
  DB_ROLES,
  eventSessions,
  events,
  lots,
  membershipPlans,
  memberships,
  newId,
  orderItems,
  orders,
  payments,
  refundItems,
  refunds,
  tickets,
} from '@meurole/db';
import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { organizationContext, userContext } from '../../platform/auth/request-context.js';
import { DbService, type DbTransaction } from '../../platform/db/db.service.js';
import { conflict, notFound, unprocessable } from '../../platform/errors/domain-error.js';
import { isUniqueViolation } from '../../platform/errors/postgres-errors.js';
import { recordDomainEvent } from '../../platform/outbox/outbox.js';
import type { OrganizationAccess } from '../organizations/organization-access.js';
import {
  ALL_SUBJECTS,
  halfPriceCountOf,
  QUOTA_SCOPES,
  quantityByLot,
  releaseQuota,
  type OrderRow,
} from '../sales/reservations.js';
import { StockGate } from '../sales/stock-gate.js';
import { quoteRefund } from './refund-policy.js';
import { cancelTicketsOf } from './refund-settlement.js';
import { toRefundDtos } from './refund-views.js';

const SYSTEM = { role: DB_ROLES.worker };
const BUYER_REFUNDABLE_STATUSES = ['paid', 'fulfilled', 'partially_refunded'];
const COMMITTED_REFUND_STATUSES = ['approved', 'processing', 'succeeded'] as const;

@Injectable()
export class RefundsService {
  constructor(
    private readonly db: DbService,
    private readonly stockGate: StockGate,
  ) {}

  async quote(user: AuthUser, orderId: string, now = new Date()): Promise<RefundQuoteDto> {
    return this.db.transaction(userContext(user), async (transaction) => {
      const { quote } = await this.quoteWithin(transaction, user, orderId, now);
      return quote;
    });
  }

  async request(
    user: AuthUser,
    orderId: string,
    input: CreateRefundInput,
    now = new Date(),
  ): Promise<RefundDto> {
    const { refundId, autoApprove } = await this.db.transaction(
      userContext(user),
      async (transaction) => {
        const { order, quote } = await this.quoteWithin(transaction, user, orderId, now);
        if (!quote.eligible || !quote.basis || !order.paidPaymentId) {
          throw unprocessable('refund_not_allowed', 'Este pedido não pode ser reembolsado agora.', {
            reason: quote.ineligibleReason,
          });
        }
        let chosenItems = quote.items;
        if (input.orderItemIds) {
          const wantedItemIds = new Set(input.orderItemIds);
          chosenItems = quote.items.filter((item) => wantedItemIds.has(item.orderItemId));
          if (chosenItems.length !== wantedItemIds.size) {
            throw unprocessable(
              'item_not_refundable',
              'Algum dos ingressos escolhidos não pode ser reembolsado.',
            );
          }
        }

        const newRefundId = newId();
        try {
          await transaction.insert(refunds).values({
            id: newRefundId,
            organizationId: order.organizationId,
            orderId: order.id,
            paymentId: order.paidPaymentId,
            userId: user.id,
            requestedBy: user.id,
            origin: 'buyer',
            basis: quote.basis,
            status: 'requested',
            amountCents: chosenItems.reduce((total, item) => total + item.amountCents, 0),
            reason: input.reason ?? null,
          });
          await transaction.insert(refundItems).values(
            chosenItems.map((item) => ({
              refundId: newRefundId,
              orderItemId: item.orderItemId,
              organizationId: order.organizationId,
              userId: user.id,
              amountCents: item.amountCents,
            })),
          );
        } catch (error) {
          if (isUniqueViolation(error)) {
            throw conflict(
              'refund_already_requested',
              'Já existe um reembolso para algum desses ingressos.',
            );
          }
          throw error;
        }
        return { refundId: newRefundId, autoApprove: quote.autoApprove };
      },
    );

    if (autoApprove) await this.approve(refundId, null);
    return this.db.transaction(userContext(user), async (transaction) =>
      this.dtoWithin(transaction, refundId),
    );
  }

  async listMine(user: AuthUser): Promise<RefundDto[]> {
    return this.db.transaction(userContext(user), async (transaction) => {
      const rows = await transaction
        .select()
        .from(refunds)
        .where(eq(refunds.userId, user.id))
        .orderBy(desc(refunds.createdAt))
        .limit(50);
      return toRefundDtos(transaction, rows);
    });
  }

  async listForOrganization(
    user: AuthUser,
    access: OrganizationAccess,
    status?: RefundStatus,
  ): Promise<RefundDto[]> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const rows = await transaction
          .select()
          .from(refunds)
          .where(
            and(
              eq(refunds.organizationId, access.organizationId),
              status ? eq(refunds.status, status) : undefined,
            ),
          )
          .orderBy(desc(refunds.createdAt))
          .limit(100);
        return toRefundDtos(transaction, rows);
      },
    );
  }

  async approveForOrganization(
    user: AuthUser,
    access: OrganizationAccess,
    refundId: string,
  ): Promise<RefundDto> {
    await this.assertBelongsToOrganization(user, access, refundId);
    await this.approve(refundId, user.id);
    return this.systemDto(refundId);
  }

  async reject(
    user: AuthUser,
    access: OrganizationAccess,
    refundId: string,
    reason: string,
  ): Promise<RefundDto> {
    await this.assertBelongsToOrganization(user, access, refundId);
    await this.db.transaction(SYSTEM, async (transaction) => {
      const refund = await lockRefund(transaction, refundId);
      if (refund.status !== 'requested') {
        throw conflict('refund_already_decided', 'Este reembolso já foi decidido.');
      }
      await transaction
        .update(refunds)
        .set({
          status: 'rejected',
          rejectionReason: reason,
          decidedBy: user.id,
          decidedAt: new Date(),
        })
        .where(eq(refunds.id, refundId));
      // Libera os ingressos para um novo pedido de reembolso.
      await transaction
        .update(refundItems)
        .set({ active: false })
        .where(eq(refundItems.refundId, refundId));
    });
    return this.systemDto(refundId);
  }

  // Reembolso que falhou no provedor volta para a fila com outra chave de idempotência.
  async retry(user: AuthUser, access: OrganizationAccess, refundId: string): Promise<RefundDto> {
    await this.assertBelongsToOrganization(user, access, refundId);
    await this.db.transaction(SYSTEM, async (transaction) => {
      const refund = await lockRefund(transaction, refundId);
      if (refund.status !== 'failed') {
        throw conflict('refund_not_failed', 'Só um reembolso que falhou pode ser tentado de novo.');
      }
      await transaction
        .update(refunds)
        .set({
          status: 'approved',
          providerAttempt: refund.providerAttempt + 1,
          providerRefundId: null,
          failureReason: null,
        })
        .where(eq(refunds.id, refundId));
      await recordRefundApproved(transaction, refundId);
    });
    return this.systemDto(refundId);
  }

  // Aprovação: cancela os ingressos, devolve-os à venda e agenda a execução no provedor.
  async approve(refundId: string, decidedBy: string | null): Promise<void> {
    const lotsToResync = await this.db.transaction(SYSTEM, async (transaction) => {
      const refund = await lockRefund(transaction, refundId);
      if (refund.status === 'rejected') {
        throw conflict('refund_already_decided', 'Este reembolso já foi rejeitado.');
      }
      if (refund.status !== 'requested') return [];

      const [payment] = await transaction
        .select({ amountCents: payments.amountCents })
        .from(payments)
        .where(eq(payments.id, refund.paymentId));
      const [committed] = await transaction
        .select({
          totalCents: sql`coalesce(sum(${refunds.amountCents}), 0)`.mapWith(Number),
        })
        .from(refunds)
        .where(
          and(
            eq(refunds.paymentId, refund.paymentId),
            inArray(refunds.status, [...COMMITTED_REFUND_STATUSES]),
          ),
        );
      if (!payment || (committed?.totalCents ?? 0) + refund.amountCents > payment.amountCents) {
        throw unprocessable('refund_exceeds_payment', 'O reembolso passa do valor pago.');
      }

      const items = await transaction
        .select({
          orderItemId: refundItems.orderItemId,
          lotId: orderItems.lotId,
          priceVariant: orderItems.priceVariant,
        })
        .from(refundItems)
        .innerJoin(orderItems, eq(orderItems.id, refundItems.orderItemId))
        .where(eq(refundItems.refundId, refundId));
      const orderItemIds = items.map((item) => item.orderItemId);

      const usedTickets =
        orderItemIds.length === 0
          ? []
          : await transaction
              .select({ id: tickets.id })
              .from(tickets)
              .where(and(inArray(tickets.orderItemId, orderItemIds), eq(tickets.status, 'used')));
      if (usedTickets.length > 0) {
        throw unprocessable('ticket_already_used', 'Um dos ingressos já foi usado na entrada.');
      }

      await cancelTicketsOf(transaction, orderItemIds);
      const [order] = await transaction.select().from(orders).where(eq(orders.id, refund.orderId));
      const releasedLots = order ? await returnToSale(transaction, order, items) : [];

      await transaction
        .update(refunds)
        .set({ status: 'approved', decidedBy, decidedAt: new Date() })
        .where(eq(refunds.id, refundId));
      await recordRefundApproved(transaction, refundId);
      return releasedLots;
    });
    await this.stockGate.forget(lotsToResync);
  }

  private async quoteWithin(
    transaction: DbTransaction,
    user: AuthUser,
    orderId: string,
    now: Date,
  ): Promise<{ order: OrderRow; quote: RefundQuoteDto }> {
    const [row] = await transaction
      .select({
        order: orders,
        event: events,
        sessionStartsAt: eventSessions.startsAt,
        memberExtendedRefund: membershipPlans.extendedRefund,
      })
      .from(orders)
      .innerJoin(events, eq(events.id, orders.eventId))
      .innerJoin(eventSessions, eq(eventSessions.id, orders.sessionId))
      // Assinatura usada no pedido; o prazo estendido segue o plano atual dela (Mais).
      .leftJoin(memberships, eq(memberships.id, orders.membershipId))
      .leftJoin(membershipPlans, eq(membershipPlans.id, memberships.planId))
      .where(and(eq(orders.id, orderId), eq(orders.userId, user.id)));
    if (!row) throw notFound('order_not_found', 'Pedido não encontrado.');
    const { order, event } = row;

    const ineligible = (reason: string): RefundQuoteDto => ({
      eligible: false,
      ineligibleReason: reason,
      basis: null,
      autoApprove: false,
      items: [],
      totalCents: 0,
    });
    // Evento cancelado tem reembolso integral automático, sem pedido do comprador.
    if (event.status === 'canceled') return { order, quote: ineligible('event_canceled') };
    if (!BUYER_REFUNDABLE_STATUSES.includes(order.status) || !order.paidAt) {
      return { order, quote: ineligible('order_not_refundable') };
    }

    const items = await transaction
      .select({
        orderItemId: orderItems.id,
        unitPriceCents: orderItems.unitPriceCents,
        feeCents: orderItems.feeCents,
        ticketStatus: tickets.status,
        activeRefundItemId: refundItems.orderItemId,
      })
      .from(orderItems)
      .leftJoin(tickets, eq(tickets.orderItemId, orderItems.id))
      .leftJoin(
        refundItems,
        and(eq(refundItems.orderItemId, orderItems.id), eq(refundItems.active, true)),
      )
      .where(eq(orderItems.orderId, orderId));
    const refundableItems = items.filter(
      (item) =>
        item.activeRefundItemId === null &&
        (item.ticketStatus === null || item.ticketStatus === 'valid'),
    );

    const quote = quoteRefund({
      policy: {
        deadlineHours: event.refundDeadlineHours,
        retentionBasisPoints: event.refundRetentionBasisPoints,
        feeRefundable: event.refundFeeRefundable,
        autoApprove: event.refundAutoApprove,
        memberOrder: order.membershipId !== null,
        memberDeadlineHours: row.memberExtendedRefund ? event.memberRefundDeadlineHours : null,
      },
      items: refundableItems,
      paidAt: order.paidAt,
      sessionStartsAt: row.sessionStartsAt,
      now,
    });
    return { order, quote };
  }

  private async assertBelongsToOrganization(
    user: AuthUser,
    access: OrganizationAccess,
    refundId: string,
  ): Promise<void> {
    const [refund] = await this.db.transaction(
      organizationContext(user, access.organizationId),
      (transaction) =>
        transaction
          .select({ id: refunds.id })
          .from(refunds)
          .where(and(eq(refunds.id, refundId), eq(refunds.organizationId, access.organizationId))),
    );
    if (!refund) throw notFound('refund_not_found', 'Reembolso não encontrado.');
  }

  private systemDto(refundId: string): Promise<RefundDto> {
    return this.db.transaction(SYSTEM, (transaction) => this.dtoWithin(transaction, refundId));
  }

  private async dtoWithin(transaction: DbTransaction, refundId: string): Promise<RefundDto> {
    const rows = await transaction.select().from(refunds).where(eq(refunds.id, refundId));
    const [dto] = await toRefundDtos(transaction, rows);
    if (!dto) throw notFound('refund_not_found', 'Reembolso não encontrado.');
    return dto;
  }
}

async function lockRefund(transaction: DbTransaction, refundId: string) {
  const [refund] = await transaction
    .select()
    .from(refunds)
    .where(eq(refunds.id, refundId))
    .for('update');
  if (!refund) throw notFound('refund_not_found', 'Reembolso não encontrado.');
  return refund;
}

export async function recordRefundApproved(
  transaction: DbTransaction,
  refundId: string,
): Promise<void> {
  await recordDomainEvent(transaction, {
    type: 'RefundApproved',
    aggregate: 'refund',
    aggregateId: refundId,
    payload: { refundId },
  });
}

// Ingresso devolvido volta ao estoque do lote e libera as cotas do comprador.
async function returnToSale(
  transaction: DbTransaction,
  order: OrderRow,
  items: { lotId: string; priceVariant: 'full' | 'half' }[],
): Promise<string[]> {
  const quantities = quantityByLot(items);
  for (const [lotId, quantity] of quantities) {
    await transaction
      .update(lots)
      .set({ sold: sql`${lots.sold} - ${quantity}` })
      .where(and(eq(lots.id, lotId), gte(lots.sold, quantity)));
  }
  if (items.length > 0) {
    await releaseQuota(
      transaction,
      QUOTA_SCOPES.eventCpf,
      order.eventId,
      order.buyerCpfHash,
      items.length,
    );
    await releaseQuota(
      transaction,
      QUOTA_SCOPES.windowUser,
      order.salesWindowId,
      order.userId,
      items.length,
    );
  }
  const halfPriceCount = halfPriceCountOf(items);
  if (halfPriceCount > 0) {
    await releaseQuota(
      transaction,
      QUOTA_SCOPES.sessionHalf,
      order.sessionId,
      ALL_SUBJECTS,
      halfPriceCount,
    );
  }
  return [...quantities.keys()];
}
