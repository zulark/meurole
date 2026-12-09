import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  Global,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { Redis } from 'ioredis';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';

export const REDIS = Symbol('REDIS');

@Injectable()
export class RedisService implements OnApplicationShutdown {
  constructor(@Inject(REDIS) readonly client: Redis) {}

  async ping(timeoutMs = 1_000): Promise<boolean> {
    const timeout = new Promise<false>((resolve) => setTimeout(() => resolve(false), timeoutMs));
    const ping = this.client
      .ping()
      .then((response) => response === 'PONG')
      .catch(() => false);
    return Promise.race([ping, timeout]);
  }

  async onApplicationShutdown(): Promise<void> {
    await this.client.quit().catch(() => this.client.disconnect());
  }
}

@Global()
@Module({
  providers: [
    {
      provide: REDIS,
      inject: [ENV],
      useFactory: async (env: Env) => {
        const logger = new Logger('Redis');
        const client = new Redis(env.REDIS_URL, {
          connectionName: 'meurole-api',
          maxRetriesPerRequest: 2,
          enableOfflineQueue: false,
        });
        client.on('error', (error) => logger.warn(error.message));
        // Espera a conexão no boot, mas sobe mesmo sem Redis: o sistema degrada, não para.
        const ready = await Promise.race([
          once(client, 'ready').then(() => true),
          sleep(3_000, false),
        ]);
        if (!ready) logger.warn('Redis indisponível no boot; seguindo em modo degradado');
        return client;
      },
    },
    RedisService,
  ],
  exports: [REDIS, RedisService],
})
export class RedisModule {}
