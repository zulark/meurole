import { Injectable, Logger } from '@nestjs/common';
import type {
  DomainEventPublisher,
  PublishedDomainEvent,
  PublishResult,
} from '../../platform/outbox/event-publisher.js';
import { DomainEventHandlers } from './domain-event-handlers.js';

// Sem Redis: entrega cada evento direto aos consumidores, dentro da rodada do relay. Evento cujo
// consumidor falha não é marcado e volta na próxima rodada (pelo menos uma vez, como no BullMQ).
@Injectable()
export class InProcessEventPublisher implements DomainEventPublisher {
  private readonly logger = new Logger(InProcessEventPublisher.name);

  constructor(private readonly handlers: DomainEventHandlers) {}

  async publish(events: PublishedDomainEvent[]): Promise<PublishResult> {
    const undeliveredOutboxIds: number[] = [];
    for (const event of events) {
      try {
        await this.handlers.handle(event.type, event.payload);
      } catch (error) {
        undeliveredOutboxIds.push(event.outboxId);
        this.logger.error(
          { outboxId: event.outboxId, type: event.type, error },
          'evento falhou; fica pendente no outbox',
        );
      }
    }
    return { undeliveredOutboxIds };
  }
}
