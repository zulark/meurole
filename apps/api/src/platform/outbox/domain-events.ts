// Eventos de domínio publicados pelo outbox. Os consumidores precisam ser idempotentes:
// a entrega é pelo menos uma vez.
export interface DomainEvents {
  OrderPaid: { orderId: string };
  OrderExpired: { orderId: string };
  OrderCanceled: { orderId: string };
  OrderNeedsRefund: { orderId: string; paymentId: string; reason: string };
  TicketsIssued: { orderId: string; ticketIds: string[] };
  RefundApproved: { refundId: string };
  EventCanceled: { eventId: string };
}

export type DomainEventType = keyof DomainEvents;

export interface DomainEvent<Type extends DomainEventType = DomainEventType> {
  type: Type;
  aggregate: 'order' | 'payment' | 'refund' | 'event';
  aggregateId: string;
  payload: DomainEvents[Type];
}
