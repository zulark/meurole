import { Logger, Module } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { REDIS } from '../../platform/redis/redis.module.js';
import { AdmissionTokens } from './admission-token.js';
import { MemoryWaitingRoomStore } from './memory-waiting-room-store.js';
import { RedisWaitingRoomStore } from './redis-waiting-room-store.js';
import { WAITING_ROOM_STORE, type WaitingRoomStore } from './waiting-room-store.js';
import { WaitingRoomService } from './waiting-room.service.js';

@Module({
  providers: [
    {
      provide: WAITING_ROOM_STORE,
      inject: [REDIS],
      useFactory: (redis: Redis | null): WaitingRoomStore => {
        if (redis) return new RedisWaitingRoomStore(redis);
        new Logger('WaitingRoom').warn('sem Redis: fila virtual em memória, use uma instância só');
        return new MemoryWaitingRoomStore();
      },
    },
    AdmissionTokens,
    WaitingRoomService,
  ],
  exports: [AdmissionTokens, WaitingRoomService],
})
export class WaitingRoomModule {}
