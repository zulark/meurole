import { Injectable } from '@nestjs/common';
import type {
  CreateEventInput,
  EventDetailDto,
  EventSummaryDto,
  UpdateEventInput,
} from '@meurole/contracts';
import { eventSessions, events, newId } from '@meurole/db';
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { organizationContext } from '../../platform/auth/request-context.js';
import { DbService, type DbTransaction } from '../../platform/db/db.service.js';
import { notFound, unprocessable } from '../../platform/errors/domain-error.js';
import { recordDomainEvent } from '../../platform/outbox/outbox.js';
import { uniqueSlug } from '../../platform/text/slug.js';
import type { OrganizationAccess } from '../organizations/organization-access.js';
import { findEditableEvent, findEvent } from './catalog-lookups.js';
import {
  loadEventTree,
  nextSessionStartsAt,
  toEventDetailDto,
  toEventSummaryDto,
  type EventTree,
} from './event-tree.js';

@Injectable()
export class EventsService {
  constructor(private readonly db: DbService) {}

  async create(
    user: AuthUser,
    access: OrganizationAccess,
    input: CreateEventInput,
  ): Promise<EventDetailDto> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const eventId = newId();
        await transaction.insert(events).values({
          id: eventId,
          organizationId: access.organizationId,
          slug: uniqueSlug(input.title),
          ...input,
        });
        return this.detailWithin(transaction, eventId);
      },
    );
  }

  async list(user: AuthUser, access: OrganizationAccess): Promise<EventSummaryDto[]> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const eventRows = await transaction
          .select()
          .from(events)
          .where(eq(events.organizationId, access.organizationId))
          .orderBy(desc(events.createdAt));
        if (eventRows.length === 0) return [];

        const sessionRows = await transaction
          .select()
          .from(eventSessions)
          .where(
            inArray(
              eventSessions.eventId,
              eventRows.map((event) => event.id),
            ),
          );
        const now = new Date();
        return eventRows.map((event) =>
          toEventSummaryDto(
            event,
            nextSessionStartsAt(
              sessionRows.filter((session) => session.eventId === event.id),
              now,
            ),
          ),
        );
      },
    );
  }

  async detail(
    user: AuthUser,
    access: OrganizationAccess,
    eventId: string,
  ): Promise<EventDetailDto> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        await findEvent(transaction, access.organizationId, eventId);
        return this.detailWithin(transaction, eventId);
      },
    );
  }

  async update(
    user: AuthUser,
    access: OrganizationAccess,
    eventId: string,
    input: UpdateEventInput,
  ): Promise<EventDetailDto> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        await findEditableEvent(transaction, access.organizationId, eventId);
        await transaction
          .update(events)
          .set(input)
          .where(and(eq(events.id, eventId), eq(events.organizationId, access.organizationId)));
        return this.detailWithin(transaction, eventId);
      },
    );
  }

  async publish(
    user: AuthUser,
    access: OrganizationAccess,
    eventId: string,
  ): Promise<EventDetailDto> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        const event = await findEditableEvent(transaction, access.organizationId, eventId);
        if (event.status === 'published') {
          throw unprocessable('event_already_published', 'Evento já está publicado.');
        }

        const tree = await this.treeWithin(transaction, eventId);
        const problems = publishProblems(tree, new Date());
        if (problems.length > 0) {
          throw unprocessable('event_not_ready', 'O evento ainda não pode ser publicado.', {
            problems,
          });
        }

        await transaction
          .update(events)
          .set({ status: 'published', publishedAt: new Date() })
          .where(and(eq(events.id, eventId), eq(events.organizationId, access.organizationId)));
        return this.detailWithin(transaction, eventId);
      },
    );
  }

  // Tira o evento de venda; o worker invalida os ingressos e reembolsa todos os pedidos.
  async cancel(
    user: AuthUser,
    access: OrganizationAccess,
    eventId: string,
  ): Promise<EventDetailDto> {
    return this.db.transaction(
      organizationContext(user, access.organizationId),
      async (transaction) => {
        await findEditableEvent(transaction, access.organizationId, eventId);
        await transaction
          .update(events)
          .set({ status: 'canceled', canceledAt: new Date() })
          .where(and(eq(events.id, eventId), eq(events.organizationId, access.organizationId)));
        await recordDomainEvent(transaction, {
          type: 'EventCanceled',
          aggregate: 'event',
          aggregateId: eventId,
          payload: { eventId },
        });
        return this.detailWithin(transaction, eventId);
      },
    );
  }

  private async treeWithin(transaction: DbTransaction, eventId: string): Promise<EventTree> {
    const tree = await loadEventTree(transaction, eventId, { includeAccessCounts: true });
    if (!tree) throw notFound('event_not_found', 'Evento não encontrado.');
    return tree;
  }

  private async detailWithin(transaction: DbTransaction, eventId: string): Promise<EventDetailDto> {
    return toEventDetailDto(await this.treeWithin(transaction, eventId));
  }
}

export function publishProblems(tree: EventTree, now: Date): string[] {
  const problems: string[] = [];
  const upcomingSessions = tree.sessions.filter(
    (session) => session.status === 'scheduled' && session.startsAt > now,
  );
  if (upcomingSessions.length === 0) problems.push('Cadastre ao menos uma sessão futura.');

  for (const session of upcomingSessions) {
    const label = `Sessão de ${session.startsAt.toISOString()}`;
    const activeTicketTypes = tree.ticketTypes.filter(
      (ticketType) => ticketType.sessionId === session.id && ticketType.status === 'active',
    );
    if (activeTicketTypes.length === 0)
      problems.push(`${label}: cadastre um tipo de ingresso ativo.`);

    for (const ticketType of activeTicketTypes) {
      const hasLot = tree.lots.some((lot) => lot.ticketTypeId === ticketType.id);
      if (!hasLot) problems.push(`${label}: "${ticketType.name}" precisa de ao menos um lote.`);
    }

    const hasSalesWindow = tree.salesWindows.some(
      (salesWindow) => salesWindow.sessionId === session.id,
    );
    if (!hasSalesWindow) problems.push(`${label}: cadastre ao menos uma janela de venda.`);
  }
  return problems;
}
