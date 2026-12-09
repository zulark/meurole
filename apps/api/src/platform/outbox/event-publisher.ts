import type { DomainEventType } from './domain-events.js';

export const DOMAIN_EVENT_PUBLISHER = Symbol('DOMAIN_EVENT_PUBLISHER');

export interface PublishedDomainEvent {
  outboxId: number;
  type: DomainEventType;
  payload: unknown;
}

// Transporte dos eventos do outbox. Hoje BullMQ; um broker (Kafka/Redpanda) entra aqui sem
// tocar no domínio quando houver vários consumidores independentes.
export interface DomainEventPublisher {
  publish(events: PublishedDomainEvent[]): Promise<void>;
}
