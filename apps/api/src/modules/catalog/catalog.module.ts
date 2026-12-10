import { Module } from '@nestjs/common';
import { IMAGE_STORAGE, SupabaseImageStorage } from '../../platform/storage/image-storage.js';
import { IdentityModule } from '../identity/identity.module.js';
import { EventStructureController } from './event-structure.controller.js';
import { EventsController } from './events.controller.js';
import { EventsService } from './events.service.js';
import { FavoritesController } from './favorites.controller.js';
import { FavoritesService } from './favorites.service.js';
import { PublicCatalogController } from './public-catalog.controller.js';
import { PublicCatalogService } from './public-catalog.service.js';
import { SalesWindowsService } from './sales-windows.service.js';
import { SessionsService } from './sessions.service.js';
import { TicketTypesService } from './ticket-types.service.js';

@Module({
  imports: [IdentityModule],
  controllers: [
    EventsController,
    EventStructureController,
    PublicCatalogController,
    FavoritesController,
  ],
  providers: [
    EventsService,
    SessionsService,
    TicketTypesService,
    SalesWindowsService,
    PublicCatalogService,
    FavoritesService,
    { provide: IMAGE_STORAGE, useClass: SupabaseImageStorage },
  ],
})
export class CatalogModule {}
