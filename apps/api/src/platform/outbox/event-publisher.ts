import type { DomainEventType } from './domain-events.js';

export const DOMAIN_EVENT_PUBLISHER = Symbol('DOMAIN_EVENT_PUBLISHER');

export interface PublishedDomainEvent {
  outboxId: number;
  type: DomainEventType;
  payload: unknown;
}

export interface PublishResult {
  // Eventos que não foram entregues: continuam pendentes no outbox para a próxima rodada.
  undeliveredOutboxIds: number[];
}

// Transporte dos eventos do outbox. BullMQ com Redis, entrega no próprio processo sem ele; um
// broker (Kafka/Redpanda) entra aqui sem tocar no domínio quando houver vários consumidores.
export interface DomainEventPublisher {
  publish(events: PublishedDomainEvent[]): Promise<PublishResult>;
}
