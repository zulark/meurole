import type { OrderDto } from '@meurole/contracts';
import { eventSessions, events, orderItems, orders, payments } from '@meurole/db';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import type { DbTransaction } from '../../platform/db/db.service.js';

// Monta os pedidos com evento, sessão, itens e o pagamento mais recente.
// As políticas de RLS decidem o que a transação enxerga (comprador ou empresa).
export async function loadOrderViews(
  transaction: DbTransaction,
  orderIds: string[],
): Promise<OrderDto[]> {
  if (orderIds.length === 0) return [];
  const orderRows = await transaction
    .select({ order: orders, event: events, session: eventSessions })
    .from(orders)
    .innerJoin(events, eq(events.id, orders.eventId))
    .innerJoin(eventSessions, eq(eventSessions.id, orders.sessionId))
    .where(inArray(orders.id, orderIds))
    .orderBy(desc(orders.createdAt));
  const [itemRows, paymentRows] = await Promise.all([
    transaction
      .select()
      .from(orderItems)
      .where(inArray(orderItems.orderId, orderIds))
      .orderBy(asc(orderItems.createdAt), asc(orderItems.id)),
    transaction
      .select()
      .from(payments)
      .where(inArray(payments.orderId, orderIds))
      .orderBy(desc(payments.createdAt)),
  ]);

  return orderRows.map(({ order, event, session }) => {
    const latestPayment = paymentRows.find((payment) => payment.orderId === order.id);
    const items = itemRows.filter((item) => item.orderId === order.id);
    return {
      id: order.id,
      status: order.status,
      event: { id: event.id, title: event.title, venueName: event.venueName, city: event.city },
      session: { id: session.id, startsAt: session.startsAt.toISOString() },
      salesWindowId: order.salesWindowId,
      subtotalCents: order.subtotalCents,
      feesCents: order.feesCents,
      feeDiscountCents: items.reduce((total, item) => total + item.feeDiscountCents, 0),
      totalCents: order.totalCents,
      currency: order.currency,
      expiresAt: order.expiresAt.toISOString(),
      paidAt: order.paidAt?.toISOString() ?? null,
      createdAt: order.createdAt.toISOString(),
      items: items.map((item) => ({
        id: item.id,
        ticketTypeId: item.ticketTypeId,
        ticketTypeName: item.ticketTypeName,
        lotId: item.lotId,
        lotName: item.lotName,
        priceVariant: item.priceVariant,
        unitPriceCents: item.unitPriceCents,
        feeCents: item.feeCents,
        feeDiscountCents: item.feeDiscountCents,
        holderName: item.holderName,
      })),
      payment: latestPayment
        ? { id: latestPayment.id, method: latestPayment.method, status: latestPayment.status }
        : null,
    };
  });
}
