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
import { OutboxRelay } from '../../platform/outbox/outbox-relay.js';
import { JOBS, QUEUES } from '../../platform/queue/queue.constants.js';
import { PaymentReconciliationService } from '../refunds/payment-reconciliation.service.js';
import { WaitingRoomService } from '../waiting-room/waiting-room.service.js';
import { DomainEventHandlers } from './domain-event-handlers.js';
import { OrderExpirationService } from './order-expiration.service.js';

const MAINTENANCE_SCHEDULE = [
  { name: JOBS.relayOutbox, every: 1_000 },
  { name: JOBS.admitWaitingRoom, every: 1_000 },
  { name: JOBS.expireOrders, every: 5_000 },
  { name: JOBS.reconcilePayments, every: 5 * 60_000 },
];

// Rotinas da venda no processo worker: relay do outbox, admissão da fila, expiração de pedidos,
// reconciliação com o provedor e os consumidores dos eventos de domínio.
@Injectable()
export class SalesWorker implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(SalesWorker.name);
  private maintenanceQueue?: Queue;
  private workers: Worker[] = [];

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly outboxRelay: OutboxRelay,
    private readonly waitingRoom: WaitingRoomService,
    private readonly orderExpiration: OrderExpirationService,
    private readonly domainEventHandlers: DomainEventHandlers,
    private readonly reconciliation: PaymentReconciliationService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const connection = { url: this.env.REDIS_URL, maxRetriesPerRequest: null };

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
      async (job) => {
        if (job.name === JOBS.relayOutbox) {
          // Esvazia o backlog em lotes antes de devolver o worker.
          while ((await this.outboxRelay.relayBatch()) > 0);
        } else if (job.name === JOBS.admitWaitingRoom) {
          await this.waitingRoom.admitNextBatches();
        } else if (job.name === JOBS.expireOrders) {
          while ((await this.orderExpiration.expireDue()) > 0);
        } else if (job.name === JOBS.reconcilePayments) {
          await this.reconciliation.reconcile();
        }
      },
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
