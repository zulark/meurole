import { Logger } from '@nestjs/common';
import { InProcessScheduler } from './in-process-scheduler.js';

function controllableJob() {
  const finishers: (() => void)[] = [];
  const run = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finishers.push(resolve);
      }),
  );
  const finishCurrentRun = () => finishers.shift()?.();
  return { run, finishCurrentRun };
}

describe('InProcessScheduler', () => {
  let scheduler: InProcessScheduler;

  beforeEach(() => {
    vi.useFakeTimers();
    scheduler = new InProcessScheduler();
  });

  afterEach(async () => {
    await vi.runOnlyPendingTimersAsync();
    vi.useRealTimers();
  });

  it('roda na partida e repete no intervalo depois de cada rodada', async () => {
    const run = vi.fn(async () => {});
    scheduler.schedule({ name: 'rotina', every: 1_000, run });

    await vi.advanceTimersByTimeAsync(0);
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(run).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(run).toHaveBeenCalledTimes(5);
    await scheduler.stop();
  });

  it('não sobrepõe rodadas da mesma rotina', async () => {
    const job = controllableJob();
    scheduler.schedule({ name: 'lenta', every: 1_000, run: job.run });

    await vi.advanceTimersByTimeAsync(10_000);
    expect(job.run).toHaveBeenCalledTimes(1);

    job.finishCurrentRun();
    await vi.advanceTimersByTimeAsync(999);
    expect(job.run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(job.run).toHaveBeenCalledTimes(2);
    job.finishCurrentRun();
    await scheduler.stop();
  });

  it('segue agendando depois de uma rodada com erro', async () => {
    const logError = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    const run = vi.fn().mockRejectedValueOnce(new Error('falhou')).mockResolvedValue(undefined);
    scheduler.schedule({ name: 'instavel', every: 1_000, run });

    await vi.advanceTimersByTimeAsync(1_000);
    expect(run).toHaveBeenCalledTimes(2);
    expect(logError).toHaveBeenCalledTimes(1);
    logError.mockRestore();
    await scheduler.stop();
  });

  it('stop espera a rodada em andamento e não agenda mais nada', async () => {
    const job = controllableJob();
    scheduler.schedule({ name: 'lenta', every: 1_000, run: job.run });
    await vi.advanceTimersByTimeAsync(0);

    let stopped = false;
    const stopping = scheduler.stop().then(() => {
      stopped = true;
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(stopped).toBe(false);

    job.finishCurrentRun();
    await stopping;
    expect(stopped).toBe(true);

    await vi.advanceTimersByTimeAsync(10_000);
    expect(job.run).toHaveBeenCalledTimes(1);
  });

  it('stop antes da primeira rodada cancela tudo', async () => {
    const run = vi.fn(async () => {});
    scheduler.schedule({ name: 'rotina', every: 1_000, run });
    await scheduler.stop();

    await vi.advanceTimersByTimeAsync(5_000);
    expect(run).not.toHaveBeenCalled();
  });
});
