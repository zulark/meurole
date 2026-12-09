import { Injectable, Logger } from '@nestjs/common';
import {
  DB_ROLES,
  newId,
  orderItems,
  orders,
  payments,
  refundItems,
  refunds,
  tickets,
} from '@meurole/db';
import { and, asc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { DbService, type DbTransaction } from '../../platform/db/db.service.js';
import type { DomainEvents } from '../../platform/outbox/domain-events.js';
import { recordDomainEvent } from '../../platform/outbox/outbox.js';
import { releaseReservation } from '../sales/reservations.js';
import { StockGate } from '../sales/stock-gate.js';
import { recordRefundApproved } from './refunds.service.js';

const SYSTEM = { role: DB_ROLES.worker };
const BATCH_SIZE = 100;
const PAID_STATUSES = ['paid', 'fulfilled', 'partially_refunded'] as const;

// Reembolsos que ninguém pede: pagamento que não virou compra e evento cancelado.
@Injectable()
export class RefundAutomationService {
  private readonly logger = new Logger(RefundAutomationService.name);

  constructor(
    private readonly db: DbService,
    private readonly stockGate: StockGate,
  ) {}

  // Consumidor do OrderNeedsRefund. O índice único por (pagamento, origem) torna a entrega
  // repetida inofensiva.
  async refundPaymentIssue(payload: DomainEvents['OrderNeedsRefund']): Promise<void> {
    const origin = payload.reason === 'duplicate_payment' ? 'duplicate_payment' : 'late_payment';
    await this.db.transaction(SYSTEM, async (transaction) => {
      const [payment] = await transaction
        .select()
        .from(payments)
        .where(eq(payments.id, payload.paymentId));
      if (!payment || payment.status !== 'succeeded' || payment.amountCents <= 0) return;

      const inserted = await transaction
        .insert(refunds)
        .values({
          id: newId(),
          organizationId: payment.organizationId,
          orderId: payment.orderId,
          paymentId: payment.id,
          userId: payment.userId,
          origin,
          basis: 'payment_issue',
          status: 'approved',
          amountCents: payment.amountCents,
          reason: payload.reason,
          decidedAt: new Date(),
        })
        .onConflictDoNothing()
        .returning({ id: refunds.id });
      if (inserted[0]) await recordRefundApproved(transaction, inserted[0].id);
    });
  }

  // Consumidor do EventCanceled: invalida os ingressos, encerra as reservas abertas e devolve
  // integralmente cada pedido pago, em lotes.
  async refundCanceledEvent(eventId: string): Promise<number> {
    await this.db.transaction(SYSTEM, async (transaction) => {
      await transaction
        .update(tickets)
        .set({ status: 'canceled', canceledAt: new Date() })
        .where(and(eq(tickets.eventId, eventId), eq(tickets.status, 'valid')));
      await this.rejectPendingRequests(transaction, eventId);
    });
    while ((await this.cancelAwaitingOrders(eventId)) > 0);

    let refundedOrders = 0;
    for (;;) {
      const batchCount = await this.refundNextBatch(eventId);
      if (batchCount === 0) break;
      refundedOrders += batchCount;
    }
    this.logger.log({ eventId, refundedOrders }, 'reembolsos do evento cancelado criados');
    return refundedOrders;
  }

  // Pedidos ainda em análise pela política da empresa dão lugar ao reembolso integral.
  private async rejectPendingRequests(transaction: DbTransaction, eventId: string): Promise<void> {
    const pending = await transaction
      .update(refunds)
      .set({
        status: 'rejected',
        rejectionReason: 'Evento cancelado: o reembolso integral é automático.',
        decidedAt: new Date(),
      })
      .where(
        and(
          eq(refunds.status, 'requested'),
          inArray(
            refunds.orderId,
            transaction.select({ id: orders.id }).from(orders).where(eq(orders.eventId, eventId)),
          ),
        ),
      )
      .returning({ id: refunds.id });
    if (pending.length === 0) return;
    await transaction
      .update(refundItems)
      .set({ active: false })
      .where(
        inArray(
          refundItems.refundId,
          pending.map((refund) => refund.id),
        ),
      );
  }

  private async cancelAwaitingOrders(eventId: string): Promise<number> {
    const releasedLots = new Set<string>();
    const canceledCount = await this.db.transaction(SYSTEM, async (transaction) => {
      const awaitingOrders = await transaction
        .select()
        .from(orders)
        .where(and(eq(orders.eventId, eventId), eq(orders.status, 'awaiting_payment')))
        .limit(BATCH_SIZE)
        .for('update');
      for (const order of awaitingOrders) {
        await transaction
          .update(orders)
          .set({ status: 'canceled', closedAt: new Date() })
          .where(eq(orders.id, order.id));
        for (const lotId of (await releaseReservation(transaction, order)).keys()) {
          releasedLots.add(lotId);
        }
        await recordDomainEvent(transaction, {
          type: 'OrderCanceled',
          aggregate: 'order',
          aggregateId: order.id,
          payload: { orderId: order.id },
        });
      }
      return awaitingOrders.length;
    });
    await this.stockGate.forget([...releasedLots]);
    return canceledCount;
  }

  private async refundNextBatch(eventId: string): Promise<number> {
    return this.db.transaction(SYSTEM, async (transaction) => {
      const pendingOrders = await transaction
        .select()
        .from(orders)
        .where(
          and(
            eq(orders.eventId, eventId),
            inArray(orders.status, [...PAID_STATUSES]),
            isNotNull(orders.paidPaymentId),
            sql`exists (
              select 1 from app.order_items item
              where item.order_id = ${orders.id}
                and item.unit_price_cents + item.fee_cents > 0
                and not exists (
                  select 1 from app.refund_items refunded
                  where refunded.order_item_id = item.id and refunded.active
                )
            )`,
          ),
        )
        .orderBy(asc(orders.id))
        .limit(BATCH_SIZE)
        .for('update');

      for (const order of pendingOrders) {
        const items = await transaction
          .select({
            orderItemId: orderItems.id,
            amountCents: sql`${orderItems.unitPriceCents} + ${orderItems.feeCents}`.mapWith(Number),
          })
          .from(orderItems)
          .leftJoin(
            refundItems,
            and(eq(refundItems.orderItemId, orderItems.id), eq(refundItems.active, true)),
          )
          .where(
            and(
              eq(orderItems.orderId, order.id),
              sql`${refundItems.orderItemId} is null`,
              sql`${orderItems.unitPriceCents} + ${orderItems.feeCents} > 0`,
            ),
          );
        const refundId = newId();
        await transaction.insert(refunds).values({
          id: refundId,
          organizationId: order.organizationId,
          orderId: order.id,
          paymentId: order.paidPaymentId!,
          userId: order.userId,
          origin: 'event_canceled',
          basis: 'event_canceled',
          status: 'approved',
          amountCents: items.reduce((total, item) => total + item.amountCents, 0),
          decidedAt: new Date(),
        });
        await transaction.insert(refundItems).values(
          items.map((item) => ({
            refundId,
            orderItemId: item.orderItemId,
            organizationId: order.organizationId,
            userId: order.userId,
            amountCents: item.amountCents,
          })),
        );
        await recordRefundApproved(transaction, refundId);
      }
      return pendingOrders.length;
    });
  }
}
