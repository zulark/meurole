import { Module } from '@nestjs/common';
import { EventStructureController } from './event-structure.controller.js';
import { EventsController } from './events.controller.js';
import { EventsService } from './events.service.js';
import { PublicCatalogController } from './public-catalog.controller.js';
import { PublicCatalogService } from './public-catalog.service.js';
import { SalesWindowsService } from './sales-windows.service.js';
import { SessionsService } from './sessions.service.js';
import { TicketTypesService } from './ticket-types.service.js';

@Module({
  controllers: [EventsController, EventStructureController, PublicCatalogController],
  providers: [
    EventsService,
    SessionsService,
    TicketTypesService,
    SalesWindowsService,
    PublicCatalogService,
  ],
})
export class CatalogModule {}
