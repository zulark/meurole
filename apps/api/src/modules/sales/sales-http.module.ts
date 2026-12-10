import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { OrganizationRefundsController } from '../refunds/organization-refunds.controller.js';
import { RefundsController } from '../refunds/refunds.controller.js';
import { WaitingRoomController } from '../waiting-room/waiting-room.controller.js';
import { CheckInController } from './check-in.controller.js';
import { CheckInService } from './check-in.service.js';
import { InProcessJobs } from './in-process-jobs.js';
import { OrdersController } from './orders.controller.js';
import { SalesModule } from './sales.module.js';
import { TicketsController } from './tickets.controller.js';
import { WebhooksController } from './webhooks.controller.js';

@Module({
  imports: [SalesModule, IdentityModule],
  providers: [CheckInService, InProcessJobs],
  controllers: [
    OrdersController,
    TicketsController,
    WebhooksController,
    WaitingRoomController,
    RefundsController,
    OrganizationRefundsController,
    CheckInController,
  ],
})
export class SalesHttpModule {}
