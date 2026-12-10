import { Module } from '@nestjs/common';
import { SupabaseAuthAdmin } from '../../platform/auth/supabase-auth-admin.js';
import { IdentityModule } from '../identity/identity.module.js';
import { SalesModule } from '../sales/sales.module.js';
import { PrivacyController } from './privacy.controller.js';
import { PrivacyService } from './privacy.service.js';

// Direitos do titular (LGPD, art. 18): exportar e excluir os próprios dados.
@Module({
  imports: [IdentityModule, SalesModule],
  controllers: [PrivacyController],
  providers: [PrivacyService, SupabaseAuthAdmin],
})
export class PrivacyModule {}
