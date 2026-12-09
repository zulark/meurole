import { Module } from '@nestjs/common';
import { AuthModule } from './platform/auth/auth.module.js';
import { ConfigModule } from './platform/config/config.module.js';
import { DbModule } from './platform/db/db.module.js';
import { HealthModule } from './platform/health/health.module.js';
import { LoggingModule } from './platform/logging/logging.module.js';
import { RedisModule } from './platform/redis/redis.module.js';

@Module({
  imports: [ConfigModule, LoggingModule, DbModule, RedisModule, AuthModule, HealthModule],
})
export class AppModule {}
