import { Module } from '@nestjs/common';
import { ConfigModule } from './platform/config/config.module.js';
import { DbModule } from './platform/db/db.module.js';
import { LoggingModule } from './platform/logging/logging.module.js';
import { PlatformWorker } from './platform/queue/platform.worker.js';
import { RedisModule } from './platform/redis/redis.module.js';

@Module({
  imports: [ConfigModule, LoggingModule, DbModule, RedisModule],
  providers: [PlatformWorker],
})
export class WorkerModule {}
