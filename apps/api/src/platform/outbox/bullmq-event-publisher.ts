import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { Queue } from 'bullmq';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { QUEUES } from '../queue/queue.constants.js';
import type { DomainEventPublisher, PublishedDomainEvent } from './event-publisher.js';

@Injectable()
export class BullMqEventPublisher implements DomainEventPublisher, OnApplicationShutdown {
  private queue?: Queue;

  constructor(@Inject(ENV) private readonly env: Env) {}

  async publish(events: PublishedDomainEvent[]): Promise<void> {
    if (events.length === 0) return;
    // O jobId derivado do outbox impede job duplicado se o relay repetir um lote.
    await this.getQueue().addBulk(
      events.map((event) => ({
        name: event.type,
        data: event.payload,
        opts: {
          jobId: `outbox-${event.outboxId}`,
          attempts: 8,
          backoff: { type: 'exponential', delay: 2_000 },
          removeOnComplete: 1_000,
          removeOnFail: 5_000,
        },
      })),
    );
  }

  private getQueue(): Queue {
    this.queue ??= new Queue(QUEUES.domainEvents, {
      connection: { url: this.env.REDIS_URL, maxRetriesPerRequest: null },
    });
    return this.queue;
  }

  async onApplicationShutdown(): Promise<void> {
    await this.queue?.close();
  }
}
