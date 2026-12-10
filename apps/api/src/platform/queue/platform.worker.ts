import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { Queue, Worker } from 'bullmq';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { bullMqConnection } from './bullmq-connection.js';
import { JOBS, QUEUES } from './queue.constants.js';

// Fila de plataforma: por enquanto só o heartbeat que prova o ciclo agendamento → execução.
@Injectable()
export class PlatformWorker implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(PlatformWorker.name);
  private queue?: Queue;
  private worker?: Worker;

  constructor(@Inject(ENV) private readonly env: Env) {}

  async onApplicationBootstrap(): Promise<void> {
    const connection = bullMqConnection(this.env);

    this.queue = new Queue(QUEUES.platform, { connection });
    await this.queue.upsertJobScheduler(
      JOBS.heartbeat,
      { every: 60_000 },
      { name: JOBS.heartbeat, opts: { removeOnComplete: 100, removeOnFail: 500 } },
    );

    this.worker = new Worker(
      QUEUES.platform,
      async (job) => {
        if (job.name === JOBS.heartbeat) this.logger.log('heartbeat');
      },
      { connection, concurrency: 1 },
    );
    this.worker.on('failed', (job, error) =>
      this.logger.error({ jobId: job?.id, error }, 'job falhou'),
    );
    this.logger.log(`worker ouvindo a fila "${QUEUES.platform}"`);
  }

  async onApplicationShutdown(): Promise<void> {
    await this.worker?.close();
    await this.queue?.close();
  }
}
