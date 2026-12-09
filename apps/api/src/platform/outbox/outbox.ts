import { outboxEvents } from '@meurole/db';
import type { DbTransaction } from '../db/db.service.js';
import type { DomainEvent, DomainEventType } from './domain-events.js';

// Grava o evento na mesma transação da mudança de estado: ou os dois acontecem, ou nenhum.
export async function recordDomainEvent<Type extends DomainEventType>(
  transaction: DbTransaction,
  event: DomainEvent<Type>,
): Promise<void> {
  await transaction.insert(outboxEvents).values({
    aggregate: event.aggregate,
    aggregateId: event.aggregateId,
    type: event.type,
    payload: event.payload,
  });
}
