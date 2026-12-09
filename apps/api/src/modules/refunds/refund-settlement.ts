import { orderItems, orders, refundItems, refunds, tickets } from '@meurole/db';
import { and, count, eq, inArray } from 'drizzle-orm';
import type { DbTransaction } from '../../platform/db/db.service.js';
import type { ProviderRefund } from '../payments/payment-provider.js';

const REFUNDABLE_ORDER_STATUSES = ['paid', 'fulfilled', 'partially_refunded', 'late_paid'] as const;

export async function cancelTicketsOf(
  transaction: DbTransaction,
  orderItemIds: string[],
): Promise<void> {
  if (orderItemIds.length === 0) return;
  await transaction
    .update(tickets)
    .set({ status: 'canceled', canceledAt: new Date() })
    .where(and(inArray(tickets.orderItemId, orderItemIds), eq(tickets.status, 'valid')));
}

// Aplica a resposta do provedor (chamada direta, webhook ou reconciliação) a um reembolso em
// andamento. Repetir a mesma resposta não muda nada.
export async function settleRefund(
  transaction: DbTransaction,
  refundId: string,
  result: ProviderRefund,
): Promise<void> {
  const [refund] = await transaction
    .select()
    .from(refunds)
    .where(eq(refunds.id, refundId))
    .for('update');
  if (!refund || (refund.status !== 'approved' && refund.status !== 'processing')) return;

  if (result.status === 'pending') {
    await transaction
      .update(refunds)
      .set({ status: 'processing', providerRefundId: result.providerRefundId })
      .where(eq(refunds.id, refundId));
    return;
  }
  if (result.status === 'failed') {
    await transaction
      .update(refunds)
      .set({
        status: 'failed',
        providerRefundId: result.providerRefundId,
        failureReason: result.failureReason ?? 'refund_failed',
      })
      .where(eq(refunds.id, refundId));
    return;
  }

  await transaction
    .update(refunds)
    .set({
      status: 'succeeded',
      providerRefundId: result.providerRefundId,
      failureReason: null,
      processedAt: new Date(),
    })
    .where(eq(refunds.id, refundId));
  await updateOrderAfterRefund(transaction, refund.orderId, refundId);
}

async function updateOrderAfterRefund(
  transaction: DbTransaction,
  orderId: string,
  refundId: string,
): Promise<void> {
  const [order] = await transaction
    .select({ status: orders.status })
    .from(orders)
    .where(eq(orders.id, orderId))
    .for('update');
  if (!order || !(REFUNDABLE_ORDER_STATUSES as readonly string[]).includes(order.status)) return;

  const [refundedItems] = await transaction
    .select({ total: count() })
    .from(refundItems)
    .where(eq(refundItems.refundId, refundId));
  let nextStatus: 'refunded' | 'partially_refunded' | null = null;
  if ((refundedItems?.total ?? 0) > 0) {
    const [orderItemCount] = await transaction
      .select({ total: count() })
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId));
    const [succeededItemCount] = await transaction
      .select({ total: count() })
      .from(refundItems)
      .innerJoin(refunds, eq(refunds.id, refundItems.refundId))
      .where(
        and(
          eq(refunds.orderId, orderId),
          eq(refunds.status, 'succeeded'),
          eq(refundItems.active, true),
        ),
      );
    nextStatus =
      (succeededItemCount?.total ?? 0) >= (orderItemCount?.total ?? 0)
        ? 'refunded'
        : 'partially_refunded';
  } else if (order.status === 'late_paid') {
    // Pagamento que não virou compra (estoque acabou ou evento cancelado).
    nextStatus = 'refunded';
  }
  if (nextStatus) {
    await transaction
      .update(orders)
      .set({ status: nextStatus, closedAt: new Date() })
      .where(eq(orders.id, orderId));
  }
}
