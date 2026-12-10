import { Module } from '@nestjs/common';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { IdentityModule } from './modules/identity/identity.module.js';
import { MembershipHttpModule } from './modules/membership/membership-http.module.js';
import { OrganizationsModule } from './modules/organizations/organizations.module.js';
import { PaymentProviderModule } from './modules/payments/payments-provider.module.js';
import { PrivacyModule } from './modules/privacy/privacy.module.js';
import { SalesHttpModule } from './modules/sales/sales-http.module.js';
import { AuthModule } from './platform/auth/auth.module.js';
import { ConfigModule } from './platform/config/config.module.js';
import { DbModule } from './platform/db/db.module.js';
import { HealthModule } from './platform/health/health.module.js';
import { LoggingModule } from './platform/logging/logging.module.js';
import { RateLimitModule } from './platform/rate-limit/rate-limit.module.js';
import { RedisModule } from './platform/redis/redis.module.js';
import { SecurityModule } from './platform/security/security.module.js';

@Module({
  imports: [
    ConfigModule,
    LoggingModule,
    DbModule,
    RedisModule,
    SecurityModule,
    AuthModule,
    RateLimitModule,
    HealthModule,
    IdentityModule,
    OrganizationsModule,
    CatalogModule,
    PaymentProviderModule,
    SalesHttpModule,
    MembershipHttpModule,
    PrivacyModule,
  ],
})
export class AppModule {}
