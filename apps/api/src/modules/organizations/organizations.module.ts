import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { IdentityModule } from '../identity/identity.module.js';
import { MyInvitesController, OrganizationInvitesController } from './invites.controller.js';
import { InvitesService } from './invites.service.js';
import { MembersController } from './members.controller.js';
import { MembersService } from './members.service.js';
import { OrganizationAccessGuard } from './organization-access.js';
import { OrganizationsController } from './organizations.controller.js';
import { OrganizationsService } from './organizations.service.js';

@Module({
  imports: [IdentityModule],
  controllers: [
    OrganizationsController,
    MembersController,
    OrganizationInvitesController,
    MyInvitesController,
  ],
  providers: [
    OrganizationsService,
    MembersService,
    InvitesService,
    // Guard global: depois do AuthGuard, só age em rotas com @RequireOrganizationRole.
    { provide: APP_GUARD, useClass: OrganizationAccessGuard },
  ],
})
export class OrganizationsModule {}
