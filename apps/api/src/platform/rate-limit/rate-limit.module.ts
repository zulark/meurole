import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import type { Redis } from 'ioredis';
import { REDIS } from '../redis/redis.module.js';
import { RATE_LIMIT_STORE, RateLimitGuard } from './rate-limit.guard.js';
import { MemoryRateLimitStore, RedisRateLimitStore } from './rate-limit.store.js';

// Importar depois do AuthModule: a ordem dos APP_GUARD segue a dos módulos.
@Module({
  providers: [
    {
      provide: RATE_LIMIT_STORE,
      inject: [REDIS],
      useFactory: (redis: Redis | null) =>
        redis ? new RedisRateLimitStore(redis) : new MemoryRateLimitStore(),
    },
    { provide: APP_GUARD, useClass: RateLimitGuard },
  ],
})
export class RateLimitModule {}
