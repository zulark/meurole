import { Injectable } from '@nestjs/common';
import type { CreateSessionInput, SessionDto, UpdateSessionInput } from '@meurole/contracts';
import { eventSessions, lots, newId } from '@meurole/db';
import { and, eq, sql } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { organizationContext } from '../../platform/auth/request-context.js';
import { DbService, type DbTransaction } from '../../platform/db/db.service.js';
import { conflict } from '../../platform/errors/domain-error.js';
import type { OrganizationAccess } from '../organizations/organization-access.js';
import { findEditableEvent, findSession } from './catalog-lookups.js';
import { loadEventTree, toSessionDto } from './event-tree.js';

@Injectable()
export class SessionsService {
  constructor(private readonly db: DbService) {}

  async create(
    user: AuthUser,
    access: OrganizationAccess,
    eventId: string,
    input: CreateSessionInput,
  ): Promise<SessionDto> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        await findEditableEvent(transaction, access.organizationId, eventId);
        const sessionId = newId();
        await transaction.insert(eventSessions).values({
          id: sessionId,
          organizationId: access.organizationId,
          eventId,
          ...toSessionColumns(input),
          startsAt: new Date(input.startsAt),
        });
        return this.sessionWithin(transaction, eventId, sessionId);
      },
    );
  }

  async update(
    user: AuthUser,
    access: OrganizationAccess,
    sessionId: string,
    input: UpdateSessionInput,
  ): Promise<SessionDto> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const session = await findSession(transaction, access.organizationId, sessionId);
        await findEditableEvent(transaction, access.organizationId, session.eventId);
        await transaction
          .update(eventSessions)
          .set(toSessionColumns(input))
          .where(eq(eventSessions.id, sessionId));
        return this.sessionWithin(transaction, session.eventId, sessionId);
      },
    );
  }

  async cancel(user: AuthUser, access: OrganizationAccess, sessionId: string): Promise<SessionDto> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const session = await findSession(transaction, access.organizationId, sessionId);
        await findEditableEvent(transaction, access.organizationId, session.eventId);
        await transaction
          .update(eventSessions)
          .set({ status: 'canceled' })
          .where(eq(eventSessions.id, sessionId));
        return this.sessionWithin(transaction, session.eventId, sessionId);
      },
    );
  }

  async remove(user: AuthUser, access: OrganizationAccess, sessionId: string): Promise<void> {
    await this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const session = await findSession(transaction, access.organizationId, sessionId);
        await findEditableEvent(transaction, access.organizationId, session.eventId);
        if (await hasStockMovement(transaction, eq(lots.sessionId, sessionId))) {
          throw conflict(
            'session_has_sales',
            'Sessão com vendas não pode ser excluída; cancele-a.',
          );
        }
        await transaction.delete(eventSessions).where(eq(eventSessions.id, sessionId));
      },
    );
  }

  private async sessionWithin(
    transaction: DbTransaction,
    eventId: string,
    sessionId: string,
  ): Promise<SessionDto> {
    const tree = await loadEventTree(transaction, eventId, { includeAccessCounts: true });
    const session = tree!.sessions.find((candidate) => candidate.id === sessionId)!;
    return toSessionDto(session, tree);
  }
}

function toSessionColumns(input: UpdateSessionInput) {
  return {
    ...input,
    startsAt: input.startsAt ? new Date(input.startsAt) : undefined,
    endsAt: input.endsAt ? new Date(input.endsAt) : undefined,
    doorsOpenAt: input.doorsOpenAt ? new Date(input.doorsOpenAt) : undefined,
  };
}

export async function hasStockMovement(
  transaction: DbTransaction,
  condition: ReturnType<typeof eq>,
): Promise<boolean> {
  const [row] = await transaction
    .select({ moved: sql<boolean>`coalesce(bool_or(${lots.held} + ${lots.sold} > 0), false)` })
    .from(lots)
    .where(and(condition));
  return row?.moved ?? false;
}
