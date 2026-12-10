import { Logger } from '@nestjs/common';

export interface ScheduledJob {
  name: string;
  every: number;
  run: () => Promise<void>;
}

// Agenda rotinas no próprio processo quando não há Redis. A próxima rodada de uma rotina só é
// marcada quando a anterior termina, então a mesma rotina nunca roda duas vezes ao mesmo tempo.
export class InProcessScheduler {
  private readonly logger = new Logger(InProcessScheduler.name);
  private readonly timers = new Set<NodeJS.Timeout>();
  private readonly runningJobs = new Set<Promise<void>>();
  private stopped = false;

  schedule(job: ScheduledJob): void {
    const scheduleNext = (delay: number) => {
      if (this.stopped) return;
      const timer = setTimeout(() => {
        this.timers.delete(timer);
        const running: Promise<void> = job
          .run()
          .catch((error: unknown) => this.logger.error({ job: job.name, error }, 'job falhou'))
          .finally(() => {
            this.runningJobs.delete(running);
            scheduleNext(job.every);
          });
        this.runningJobs.add(running);
      }, delay);
      timer.unref();
      this.timers.add(timer);
    };
    scheduleNext(0);
  }

  // Para de agendar e espera as rodadas em andamento terminarem.
  async stop(): Promise<void> {
    this.stopped = true;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    await Promise.all(this.runningJobs);
  }
}
