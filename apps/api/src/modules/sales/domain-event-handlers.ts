import { Injectable } from '@nestjs/common';
import type { DomainEvents, DomainEventType } from '../../platform/outbox/domain-events.js';
import { RefundAutomationService } from '../refunds/refund-automation.service.js';
import { RefundExecutionService } from '../refunds/refund-execution.service.js';
import { OrderExpirationService } from './order-expiration.service.js';
import { TicketsService } from './tickets.service.js';

// Roteia cada evento de domínio para o consumidor. Todos são idempotentes.
@Injectable()
export class DomainEventHandlers {
  constructor(
    private readonly tickets: TicketsService,
    private readonly orderExpiration: OrderExpirationService,
    private readonly refundAutomation: RefundAutomationService,
    private readonly refundExecution: RefundExecutionService,
  ) {}

  async handle(type: DomainEventType, payload: unknown): Promise<void> {
    switch (type) {
      case 'OrderPaid': {
        const { orderId } = payload as DomainEvents['OrderPaid'];
        await this.tickets.issueForOrder(orderId);
        return;
      }
      case 'OrderExpired':
      case 'OrderCanceled': {
        const { orderId } = payload as DomainEvents['OrderExpired'];
        await this.orderExpiration.cancelOpenPayments(orderId);
        return;
      }
      case 'OrderNeedsRefund':
        await this.refundAutomation.refundPaymentIssue(payload as DomainEvents['OrderNeedsRefund']);
        return;
      case 'RefundApproved': {
        const { refundId } = payload as DomainEvents['RefundApproved'];
        await this.refundExecution.execute(refundId);
        return;
      }
      case 'EventCanceled': {
        const { eventId } = payload as DomainEvents['EventCanceled'];
        await this.refundAutomation.refundCanceledEvent(eventId);
        return;
      }
      case 'TicketsIssued':
        // Notificações (e-mail/push) entram depois.
        return;
    }
  }
}
