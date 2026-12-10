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

// null quando REDIS_URL não está definido: quem usa precisa ter um caminho sem Redis.
export const REDIS = Symbol('REDIS');

export type RedisStatus = 'up' | 'down' | 'disabled';

@Injectable()
export class RedisService implements OnApplicationShutdown {
  constructor(@Inject(REDIS) readonly client: Redis | null) {}

  async status(timeoutMs = 1_000): Promise<RedisStatus> {
    const client = this.client;
    if (!client) return 'disabled';
    const timeout = new Promise<false>((resolve) => setTimeout(() => resolve(false), timeoutMs));
    const ping = client
      .ping()
      .then((response) => response === 'PONG')
      .catch(() => false);
    return (await Promise.race([ping, timeout])) ? 'up' : 'down';
  }

  async onApplicationShutdown(): Promise<void> {
    const client = this.client;
    if (!client) return;
    await client.quit().catch(() => client.disconnect());
  }
}

@Global()
@Module({
  providers: [
    {
      provide: REDIS,
      inject: [ENV],
      useFactory: async (env: Env): Promise<Redis | null> => {
        const logger = new Logger('Redis');
        if (!env.REDIS_URL) {
          logger.warn(
            'sem REDIS_URL: rotinas e eventos rodam no próprio processo e o portão de estoque fica desligado',
          );
          return null;
        }
        logger.log('com Redis: filas BullMQ, fila virtual e portão de estoque no Redis');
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
