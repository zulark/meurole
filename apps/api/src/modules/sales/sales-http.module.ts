import { Module } from '@nestjs/common';
import { WaitingRoomController } from '../waiting-room/waiting-room.controller.js';
import { OrdersController } from './orders.controller.js';
import { SalesModule } from './sales.module.js';
import { TicketsController } from './tickets.controller.js';
import { WebhooksController } from './webhooks.controller.js';

@Module({
  imports: [SalesModule],
  controllers: [OrdersController, TicketsController, WebhooksController, WaitingRoomController],
})
export class SalesHttpModule {}
