import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { ENV } from '../../platform/config/config.module.js';
import type { Env } from '../../platform/config/env.js';
import { InProcessScheduler } from '../../platform/queue/in-process-scheduler.js';
import { JOBS } from '../../platform/queue/queue.constants.js';
import { MAINTENANCE_SCHEDULE, SalesMaintenance } from './sales-maintenance.js';

// Sem Redis não há worker: o processo HTTP roda as mesmas rotinas, nos mesmos intervalos.
// Com Redis não faz nada; quem roda é o SalesWorker.
@Injectable()
export class InProcessJobs implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(InProcessJobs.name);
  private readonly scheduler = new InProcessScheduler();

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly maintenance: SalesMaintenance,
  ) {}

  onApplicationBootstrap(): void {
    if (this.env.REDIS_URL) return;
    for (const job of MAINTENANCE_SCHEDULE) {
      this.scheduler.schedule({
        name: job.name,
        every: job.every,
        run: () => this.maintenance.run(job.name),
      });
    }
    this.scheduler.schedule({
      name: JOBS.heartbeat,
      every: 60_000,
      run: async () => this.logger.log('heartbeat'),
    });
    this.logger.log('rotinas de venda agendadas no próprio processo (sem Redis)');
  }

  // Antes do onApplicationShutdown, que fecha o pool do banco.
  async onModuleDestroy(): Promise<void> {
    await this.scheduler.stop();
  }
}
