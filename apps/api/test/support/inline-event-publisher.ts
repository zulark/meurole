import type {
  DomainEventPublisher,
  PublishedDomainEvent,
  PublishResult,
} from '../../src/platform/outbox/event-publisher.js';

// Guarda os eventos publicados para o teste despachar quando quiser (sem BullMQ).
export class InlineEventPublisher implements DomainEventPublisher {
  readonly published: PublishedDomainEvent[] = [];

  async publish(events: PublishedDomainEvent[]): Promise<PublishResult> {
    this.published.push(...events);
    return { undeliveredOutboxIds: [] };
  }

  takeAll(): PublishedDomainEvent[] {
    return this.published.splice(0, this.published.length);
  }
}
