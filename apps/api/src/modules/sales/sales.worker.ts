import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { Queue, Worker } from 'bullmq';
import { ENV } from '../../platform/config/config.module.js';
import type { Env } from '../../platform/config/env.js';
import type { DomainEventType } from '../../platform/outbox/domain-events.js';
import { bullMqConnection } from '../../platform/queue/bullmq-connection.js';
import { QUEUES } from '../../platform/queue/queue.constants.js';
import { DomainEventHandlers } from './domain-event-handlers.js';
import { MAINTENANCE_SCHEDULE, SalesMaintenance } from './sales-maintenance.js';

// Rotinas da venda no processo worker: relay do outbox, admissão da fila, expiração de pedidos,
// reconciliação com o provedor e os consumidores dos eventos de domínio.
@Injectable()
export class SalesWorker implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(SalesWorker.name);
  private maintenanceQueue?: Queue;
  private workers: Worker[] = [];

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly maintenance: SalesMaintenance,
    private readonly domainEventHandlers: DomainEventHandlers,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const connection = bullMqConnection(this.env);

    this.maintenanceQueue = new Queue(QUEUES.salesMaintenance, { connection });
    for (const job of MAINTENANCE_SCHEDULE) {
      await this.maintenanceQueue.upsertJobScheduler(
        job.name,
        { every: job.every },
        { name: job.name, opts: { removeOnComplete: true, removeOnFail: 100 } },
      );
    }

    const maintenanceWorker = new Worker(
      QUEUES.salesMaintenance,
      (job) => this.maintenance.run(job.name),
      { connection, concurrency: 3 },
    );

    const domainEventsWorker = new Worker(
      QUEUES.domainEvents,
      (job) => this.domainEventHandlers.handle(job.name as DomainEventType, job.data),
      { connection, concurrency: 10 },
    );

    this.workers = [maintenanceWorker, domainEventsWorker];
    for (const worker of this.workers) {
      worker.on('failed', (job, error) =>
        this.logger.error(
          { queue: worker.name, job: job?.name, jobId: job?.id, error },
          'job falhou',
        ),
      );
    }
    this.logger.log('rotinas de venda agendadas');
  }

  async onApplicationShutdown(): Promise<void> {
    await Promise.all(this.workers.map((worker) => worker.close()));
    await this.maintenanceQueue?.close();
  }
}
