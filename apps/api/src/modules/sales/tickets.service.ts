import { createHmac, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { TicketCodeDto, TicketDto } from '@meurole/contracts';
import { DB_ROLES, eventSessions, events, newId, orderItems, orders, tickets } from '@meurole/db';
import { and, desc, eq } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { userContext } from '../../platform/auth/request-context.js';
import { DbService } from '../../platform/db/db.service.js';
import { notFound, unprocessable } from '../../platform/errors/domain-error.js';
import { recordDomainEvent } from '../../platform/outbox/outbox.js';
import { DataProtectionService } from '../../platform/security/data-protection.service.js';
import { maskCpf } from '../../platform/text/cpf-mask.js';

export const CODE_STEP_MS = 30_000;
export const CODE_VERSION = 'MR1';

@Injectable()
export class TicketsService {
  constructor(
    private readonly db: DbService,
    private readonly dataProtection: DataProtectionService,
  ) {}

  // Consumidor do OrderPaid. Idempotente: tickets.order_item_id é único e o pedido só
  // passa de paid para fulfilled uma vez.
  async issueForOrder(orderId: string): Promise<string[]> {
    return this.db.transaction({ role: DB_ROLES.worker }, async (transaction) => {
      const [order] = await transaction
        .select()
        .from(orders)
        .where(eq(orders.id, orderId))
        .for('update');
      if (!order || order.status !== 'paid') return [];
      const [event] = await transaction
        .select({ status: events.status })
        .from(events)
        .where(eq(events.id, order.eventId));
      // Evento cancelado entre o pagamento e a emissão: o reembolso em massa cuida do pedido.
      if (event?.status === 'canceled') return [];

      const items = await transaction
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId));
      const issued = await transaction
        .insert(tickets)
        .values(
          items.map((item) => ({
            id: newId(),
            organizationId: order.organizationId,
            orderId,
            orderItemId: item.id,
            eventId: order.eventId,
            sessionId: order.sessionId,
            ticketTypeId: item.ticketTypeId,
            ownerUserId: order.userId,
            holderName: item.holderName,
            holderCpfLastDigits: item.holderCpfLastDigits,
            priceVariant: item.priceVariant,
            secretEncrypted: this.dataProtection.encrypt(randomBytes(32).toString('base64url')),
          })),
        )
        .onConflictDoNothing({ target: tickets.orderItemId })
        .returning({ id: tickets.id });

      await transaction
        .update(orders)
        .set({ status: 'fulfilled', fulfilledAt: new Date() })
        .where(and(eq(orders.id, orderId), eq(orders.status, 'paid')));
      const ticketIds = issued.map((ticket) => ticket.id);
      await recordDomainEvent(transaction, {
        type: 'TicketsIssued',
        aggregate: 'order',
        aggregateId: orderId,
        payload: { orderId, ticketIds },
      });
      return ticketIds;
    });
  }

  async listMine(user: AuthUser): Promise<TicketDto[]> {
    return this.db.transaction(userContext(user), async (transaction) => {
      const rows = await this.ticketQuery(transaction)
        .where(eq(tickets.ownerUserId, user.id))
        .orderBy(desc(tickets.issuedAt));
      return rows.map(toTicketDto);
    });
  }

  async get(user: AuthUser, ticketId: string): Promise<TicketDto> {
    return toTicketDto(await this.findOwned(user, ticketId));
  }

  // Código do QR que muda a cada 30 s: um print não serve para entrar.
  async currentCode(user: AuthUser, ticketId: string, now = Date.now()): Promise<TicketCodeDto> {
    const row = await this.findOwned(user, ticketId);
    if (row.ticket.status !== 'valid') {
      throw unprocessable('ticket_not_valid', 'Este ingresso não está válido.');
    }
    const secret = this.dataProtection.decrypt(row.ticket.secretEncrypted);
    const step = Math.floor(now / CODE_STEP_MS);
    return {
      code: `${CODE_VERSION}.${ticketId}.${step}.${ticketCodeSignature(secret, ticketId, step)}`,
      validUntil: new Date((step + 1) * CODE_STEP_MS).toISOString(),
    };
  }

  private async findOwned(user: AuthUser, ticketId: string) {
    const [row] = await this.db.transaction(userContext(user), (transaction) =>
      this.ticketQuery(transaction).where(
        and(eq(tickets.id, ticketId), eq(tickets.ownerUserId, user.id)),
      ),
    );
    if (!row) throw notFound('ticket_not_found', 'Ingresso não encontrado.');
    return row;
  }

  private ticketQuery(transaction: Parameters<Parameters<DbService['transaction']>[1]>[0]) {
    return transaction
      .select({
        ticket: tickets,
        ticketTypeName: orderItems.ticketTypeName,
        event: events,
        session: eventSessions,
      })
      .from(tickets)
      .innerJoin(orderItems, eq(orderItems.id, tickets.orderItemId))
      .innerJoin(events, eq(events.id, tickets.eventId))
      .innerJoin(eventSessions, eq(eventSessions.id, tickets.sessionId))
      .$dynamic();
  }
}

export function ticketCodeSignature(secret: string, ticketId: string, step: number): string {
  return createHmac('sha256', secret)
    .update(`${ticketId}.${step}`)
    .digest('base64url')
    .slice(0, 22);
}

function toTicketDto(row: {
  ticket: typeof tickets.$inferSelect;
  ticketTypeName: string;
  event: typeof events.$inferSelect;
  session: typeof eventSessions.$inferSelect;
}): TicketDto {
  return {
    id: row.ticket.id,
    status: row.ticket.status,
    priceVariant: row.ticket.priceVariant,
    ticketTypeName: row.ticketTypeName,
    holderName: row.ticket.holderName,
    holderCpfMasked: maskCpf(row.ticket.holderCpfLastDigits),
    orderId: row.ticket.orderId,
    issuedAt: row.ticket.issuedAt.toISOString(),
    event: {
      id: row.event.id,
      title: row.event.title,
      venueName: row.event.venueName,
      venueAddress: row.event.venueAddress,
      city: row.event.city,
      state: row.event.state,
    },
    session: {
      id: row.session.id,
      startsAt: row.session.startsAt.toISOString(),
      doorsOpenAt: row.session.doorsOpenAt?.toISOString() ?? null,
    },
  };
}
