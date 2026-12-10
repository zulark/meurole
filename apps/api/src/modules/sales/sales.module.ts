import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { BullMqEventPublisher } from '../../platform/outbox/bullmq-event-publisher.js';
import { DOMAIN_EVENT_PUBLISHER } from '../../platform/outbox/event-publisher.js';
import { OutboxRelay } from '../../platform/outbox/outbox-relay.js';
import { PaymentReconciliationService } from '../refunds/payment-reconciliation.service.js';
import { RefundAutomationService } from '../refunds/refund-automation.service.js';
import { RefundExecutionService } from '../refunds/refund-execution.service.js';
import { RefundsService } from '../refunds/refunds.service.js';
import { WaitingRoomModule } from '../waiting-room/waiting-room.module.js';
import { DomainEventHandlers } from './domain-event-handlers.js';
import { OrderExpirationService } from './order-expiration.service.js';
import { OrdersService } from './orders.service.js';
import { PaymentEventsService } from './payment-events.service.js';
import { PaymentsService } from './payments.service.js';
import { StockGate } from './stock-gate.js';
import { TicketsService } from './tickets.service.js';

// Serviços da venda e do pós-venda (reembolsos), usados pela API HTTP e pelo worker.
@Module({
  imports: [WaitingRoomModule, IdentityModule],
  providers: [
    StockGate,
    OrdersService,
    PaymentsService,
    PaymentEventsService,
    TicketsService,
    OrderExpirationService,
    DomainEventHandlers,
    OutboxRelay,
    RefundsService,
    RefundAutomationService,
    RefundExecutionService,
    PaymentReconciliationService,
    { provide: DOMAIN_EVENT_PUBLISHER, useClass: BullMqEventPublisher },
  ],
  exports: [
    StockGate,
    OrdersService,
    PaymentsService,
    PaymentEventsService,
    TicketsService,
    OrderExpirationService,
    DomainEventHandlers,
    OutboxRelay,
    RefundsService,
    RefundAutomationService,
    RefundExecutionService,
    PaymentReconciliationService,
    WaitingRoomModule,
  ],
})
export class SalesModule {}
