import { Injectable, Logger } from '@nestjs/common';
import type { DomainEvents, DomainEventType } from '../../platform/outbox/domain-events.js';
import { OrderExpirationService } from './order-expiration.service.js';
import { TicketsService } from './tickets.service.js';

// Roteia cada evento de domínio para o consumidor. Todos são idempotentes.
@Injectable()
export class DomainEventHandlers {
  private readonly logger = new Logger(DomainEventHandlers.name);

  constructor(
    private readonly tickets: TicketsService,
    private readonly orderExpiration: OrderExpirationService,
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
        // Reembolso automático entra na Fase 3; por ora fica registrado para o financeiro.
        this.logger.warn(payload, 'pedido precisa de reembolso');
        return;
      case 'TicketsIssued':
        // Notificações (e-mail/push) entram depois.
        return;
    }
  }
}
