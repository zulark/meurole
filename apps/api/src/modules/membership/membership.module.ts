import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { MembershipEventsService } from './membership-events.service.js';
import { MembershipExpirationService } from './membership-expiration.service.js';
import { MembershipLookup } from './membership-lookup.js';
import { MembershipService } from './membership.service.js';

// Clube Rolezeiro: serviços usados pela API HTTP e pelo worker. sales e waiting-room usam só
// a leitura da assinatura (membership-lookup.ts), conforme o ADR-002.
@Module({
  imports: [IdentityModule],
  providers: [
    MembershipLookup,
    MembershipService,
    MembershipEventsService,
    MembershipExpirationService,
  ],
  exports: [
    MembershipLookup,
    MembershipService,
    MembershipEventsService,
    MembershipExpirationService,
  ],
})
export class MembershipModule {}
