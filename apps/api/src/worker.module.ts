import { Module } from '@nestjs/common';
import { PaymentProviderModule } from './modules/payments/payments-provider.module.js';
import { SalesModule } from './modules/sales/sales.module.js';
import { SalesWorker } from './modules/sales/sales.worker.js';
import { ConfigModule } from './platform/config/config.module.js';
import { DbModule } from './platform/db/db.module.js';
import { LoggingModule } from './platform/logging/logging.module.js';
import { PlatformWorker } from './platform/queue/platform.worker.js';
import { RedisModule } from './platform/redis/redis.module.js';
import { SecurityModule } from './platform/security/security.module.js';

@Module({
  imports: [
    ConfigModule,
    LoggingModule,
    DbModule,
    RedisModule,
    SecurityModule,
    PaymentProviderModule,
    SalesModule,
  ],
  providers: [PlatformWorker, SalesWorker],
})
export class WorkerModule {}
