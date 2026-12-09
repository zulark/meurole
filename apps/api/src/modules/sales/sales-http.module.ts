import { Module } from '@nestjs/common';
import { OrganizationRefundsController } from '../refunds/organization-refunds.controller.js';
import { RefundsController } from '../refunds/refunds.controller.js';
import { WaitingRoomController } from '../waiting-room/waiting-room.controller.js';
import { OrdersController } from './orders.controller.js';
import { SalesModule } from './sales.module.js';
import { TicketsController } from './tickets.controller.js';
import { WebhooksController } from './webhooks.controller.js';

@Module({
  imports: [SalesModule],
  controllers: [
    OrdersController,
    TicketsController,
    WebhooksController,
    WaitingRoomController,
    RefundsController,
    OrganizationRefundsController,
  ],
})
export class SalesHttpModule {}
