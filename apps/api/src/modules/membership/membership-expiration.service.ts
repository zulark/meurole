import { Injectable } from '@nestjs/common';
import { DB_ROLES, memberships } from '@meurole/db';
import { sql } from 'drizzle-orm';
import { DbService } from '../../platform/db/db.service.js';
import { recordDomainEvent } from '../../platform/outbox/outbox.js';
import { membershipEvent } from './membership-events.service.js';
import { MembershipLookup } from './membership-lookup.js';

const SYSTEM = { role: DB_ROLES.worker };
const BATCH_SIZE = 200;

// Rede de segurança se um webhook não chegar: assinatura que passou do período sem renovar
// (com folga para o webhook da renovação) ou que nunca saiu de incomplete vira expired.
// A vantagem em si já para no fim do período: app.current_membership() exige período vigente.
@Injectable()
export class MembershipExpirationService {
  constructor(
    private readonly db: DbService,
    private readonly lookup: MembershipLookup,
  ) {}

  async expireDue(): Promise<number> {
    const expired = await this.db.transaction(SYSTEM, async (transaction) => {
      const rows = await transaction
        .update(memberships)
        .set({ status: 'expired', endedAt: sql`coalesce(${memberships.endedAt}, now())` })
        .where(
          sql`${memberships.id} in (
            select id from app.memberships
             where (status in ('active', 'past_due') and current_period_end < now() - interval '2 days')
                or (status = 'incomplete' and created_at < now() - interval '2 days')
             order by id
             limit ${BATCH_SIZE}
             for update skip locked)`,
        )
        .returning({ id: memberships.id, userId: memberships.userId });
      for (const row of rows)
        await recordDomainEvent(transaction, membershipEvent('MembershipExpired', row.id));
      return rows;
    });
    await this.lookup.forget(expired.map((row) => row.userId));
    return expired.length;
  }
}
