import { Module } from '@nestjs/common';
import { BullMqEventPublisher } from '../../platform/outbox/bullmq-event-publisher.js';
import { DOMAIN_EVENT_PUBLISHER } from '../../platform/outbox/event-publisher.js';
import { OutboxRelay } from '../../platform/outbox/outbox-relay.js';
import { WaitingRoomModule } from '../waiting-room/waiting-room.module.js';
import { DomainEventHandlers } from './domain-event-handlers.js';
import { OrderExpirationService } from './order-expiration.service.js';
import { OrdersService } from './orders.service.js';
import { PaymentEventsService } from './payment-events.service.js';
import { PaymentsService } from './payments.service.js';
import { StockGate } from './stock-gate.js';
import { TicketsService } from './tickets.service.js';

// Serviços da venda, usados tanto pela API HTTP quanto pelo worker.
@Module({
  imports: [WaitingRoomModule],
  providers: [
    StockGate,
    OrdersService,
    PaymentsService,
    PaymentEventsService,
    TicketsService,
    OrderExpirationService,
    DomainEventHandlers,
    OutboxRelay,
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
    WaitingRoomModule,
  ],
})
export class SalesModule {}
