import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { MembershipModule } from '../membership/membership.module.js';
import { ENV } from '../../platform/config/config.module.js';
import type { Env } from '../../platform/config/env.js';
import { BullMqEventPublisher } from '../../platform/outbox/bullmq-event-publisher.js';
import { DOMAIN_EVENT_PUBLISHER } from '../../platform/outbox/event-publisher.js';
import { OutboxRelay } from '../../platform/outbox/outbox-relay.js';
import { PaymentReconciliationService } from '../refunds/payment-reconciliation.service.js';
import { RefundAutomationService } from '../refunds/refund-automation.service.js';
import { RefundExecutionService } from '../refunds/refund-execution.service.js';
import { RefundsService } from '../refunds/refunds.service.js';
import { WaitingRoomModule } from '../waiting-room/waiting-room.module.js';
import { DomainEventHandlers } from './domain-event-handlers.js';
import { InProcessEventPublisher } from './in-process-event-publisher.js';
import { OrderExpirationService } from './order-expiration.service.js';
import { OrdersService } from './orders.service.js';
import { PaymentEventsService } from './payment-events.service.js';
import { PaymentsService } from './payments.service.js';
import { SalesMaintenance } from './sales-maintenance.js';
import { StockGate } from './stock-gate.js';
import { TicketsService } from './tickets.service.js';

// Serviços da venda e do pós-venda (reembolsos), usados pela API HTTP e pelo worker.
@Module({
  imports: [WaitingRoomModule, IdentityModule, MembershipModule],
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
    SalesMaintenance,
    BullMqEventPublisher,
    InProcessEventPublisher,
    {
      provide: DOMAIN_EVENT_PUBLISHER,
      inject: [ENV, BullMqEventPublisher, InProcessEventPublisher],
      useFactory: (env: Env, bullMq: BullMqEventPublisher, inProcess: InProcessEventPublisher) =>
        env.REDIS_URL ? bullMq : inProcess,
    },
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
    SalesMaintenance,
    WaitingRoomModule,
    MembershipModule,
  ],
})
export class SalesModule {}
