import { Inject, Injectable } from '@nestjs/common';
import { DB_ROLES, outboxEvents } from '@meurole/db';
import { asc, inArray, isNull } from 'drizzle-orm';
import { DbService } from '../db/db.service.js';
import type { DomainEventType } from './domain-events.js';
import { DOMAIN_EVENT_PUBLISHER, type DomainEventPublisher } from './event-publisher.js';

@Injectable()
export class OutboxRelay {
  constructor(
    private readonly db: DbService,
    @Inject(DOMAIN_EVENT_PUBLISHER) private readonly publisher: DomainEventPublisher,
  ) {}

  // Publica e marca na mesma transação: se a publicação falhar, o lote volta a ficar pendente.
  // Se o commit falhar depois de publicar, o lote é publicado de novo (entrega pelo menos uma vez).
  // Eventos que o publicador devolve como não entregues ficam pendentes. Retorna quantos marcou.
  async relayBatch(batchSize = 100): Promise<number> {
    return this.db.transaction({ role: DB_ROLES.worker }, async (transaction) => {
      const pending = await transaction
        .select()
        .from(outboxEvents)
        .where(isNull(outboxEvents.publishedAt))
        .orderBy(asc(outboxEvents.id))
        .limit(batchSize)
        .for('update', { skipLocked: true });
      if (pending.length === 0) return 0;

      const { undeliveredOutboxIds } = await this.publisher.publish(
        pending.map((event) => ({
          outboxId: event.id,
          type: event.type as DomainEventType,
          payload: event.payload,
        })),
      );
      const undelivered = new Set(undeliveredOutboxIds);
      const deliveredIds = pending.map((event) => event.id).filter((id) => !undelivered.has(id));
      if (deliveredIds.length === 0) return 0;
      await transaction
        .update(outboxEvents)
        .set({ publishedAt: new Date() })
        .where(inArray(outboxEvents.id, deliveredIds));
      return deliveredIds.length;
    });
  }
}
