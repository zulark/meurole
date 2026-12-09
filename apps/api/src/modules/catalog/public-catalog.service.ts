import { Injectable } from '@nestjs/common';
import type {
  PublicEventDetailDto,
  PublicEventsQuery,
  PublicEventSummaryDto,
  PublicTicketTypeDto,
} from '@meurole/contracts';
import { eventSessions, events, lots, organizations, ticketTypes } from '@meurole/db';
import { and, desc, eq, gte, ilike, lte, sql, type SQL } from 'drizzle-orm';
import { DbService } from '../../platform/db/db.service.js';
import { notFound } from '../../platform/errors/domain-error.js';
import { loadEventTree, nextSessionStartsAt, type EventTree } from './event-tree.js';
import { availabilityOf, selectCurrentLot } from './lot-selection.js';

// Sem usuário no contexto: o RLS só devolve eventos publicados e o que pertence a eles.
const ANONYMOUS = {};

@Injectable()
export class PublicCatalogService {
  constructor(private readonly db: DbService) {}

  async listEvents(query: PublicEventsQuery): Promise<{
    items: PublicEventSummaryDto[];
    page: number;
    pageSize: number;
    total: number;
  }> {
    const from = query.from ? new Date(query.from) : new Date();
    const to = query.to ? new Date(query.to) : undefined;

    const upcomingSessionCondition = and(
      eq(eventSessions.eventId, events.id),
      eq(eventSessions.status, 'scheduled'),
      gte(eventSessions.startsAt, from),
      to ? lte(eventSessions.startsAt, to) : undefined,
    );
    const nextSessionStartsAt = sql<Date | null>`(
      select min(${eventSessions.startsAt}) from ${eventSessions} where ${upcomingSessionCondition}
    )`;
    const minPriceCents = sql<number | null>`(
      select min(${lots.priceCents}) from ${lots}
      inner join ${ticketTypes} on ${ticketTypes.id} = ${lots.ticketTypeId}
      where ${lots.eventId} = ${events.id} and ${ticketTypes.status} = 'active'
    )`;

    const filters: (SQL | undefined)[] = [
      eq(events.status, 'published'),
      sql`exists (select 1 from ${eventSessions} where ${upcomingSessionCondition})`,
      query.city ? ilike(events.city, query.city) : undefined,
      query.category ? ilike(events.category, query.category) : undefined,
      query.search ? ilike(events.title, `%${escapeLikePattern(query.search)}%`) : undefined,
    ];
    const where = and(...filters);

    return this.db.transaction(ANONYMOUS, async (transaction) => {
      const [rows, [totalRow]] = await Promise.all([
        transaction
          .select({
            event: events,
            organizationName: organizations.name,
            nextSessionStartsAt,
            minPriceCents,
          })
          .from(events)
          .innerJoin(organizations, eq(organizations.id, events.organizationId))
          .where(where)
          .orderBy(sql`${nextSessionStartsAt} asc nulls last`, desc(events.publishedAt))
          .limit(query.pageSize)
          .offset((query.page - 1) * query.pageSize),
        transaction
          .select({ total: sql<number>`count(*)::int` })
          .from(events)
          .where(where),
      ]);

      return {
        items: rows.map((row) => ({
          id: row.event.id,
          title: row.event.title,
          slug: row.event.slug,
          category: row.event.category,
          coverImageUrl: row.event.coverImageUrl,
          venueName: row.event.venueName,
          city: row.event.city,
          state: row.event.state,
          organizationName: row.organizationName,
          nextSessionStartsAt: toIsoString(row.nextSessionStartsAt),
          minPriceCents: row.minPriceCents === null ? null : Number(row.minPriceCents),
        })),
        page: query.page,
        pageSize: query.pageSize,
        total: totalRow?.total ?? 0,
      };
    });
  }

  async eventDetail(eventId: string): Promise<PublicEventDetailDto> {
    return this.db.transaction(ANONYMOUS, async (transaction) => {
      const tree = await loadEventTree(transaction, eventId, { includeAccessCounts: false });
      if (!tree || tree.event.status !== 'published') {
        throw notFound('event_not_found', 'Evento não encontrado.');
      }
      const [organization] = await transaction
        .select({ name: organizations.name })
        .from(organizations)
        .where(eq(organizations.id, tree.event.organizationId));
      return toPublicEventDetail(tree, organization?.name ?? '', new Date());
    });
  }
}

export function toPublicEventDetail(
  tree: EventTree,
  organizationName: string,
  now: Date,
): PublicEventDetailDto {
  const { event } = tree;
  const activeTicketTypes = tree.ticketTypes.filter((ticketType) => ticketType.status === 'active');
  const publicTicketTypes = activeTicketTypes.map((ticketType) =>
    toPublicTicketType(ticketType, tree, now),
  );
  const currentPrices = publicTicketTypes
    .map((ticketType) => ticketType.ticketType.currentLot?.priceCents)
    .filter((price): price is number => price !== undefined);

  return {
    id: event.id,
    title: event.title,
    slug: event.slug,
    category: event.category,
    coverImageUrl: event.coverImageUrl,
    venueName: event.venueName,
    city: event.city,
    state: event.state,
    organizationName,
    nextSessionStartsAt: nextSessionStartsAt(tree.sessions, now),
    minPriceCents: currentPrices.length > 0 ? Math.min(...currentPrices) : null,
    description: event.description,
    venueAddress: event.venueAddress,
    timezone: event.timezone,
    minimumAge: event.minimumAge,
    requiresNominalTickets: event.requiresNominalTickets,
    sessions: tree.sessions.map((session) => ({
      id: session.id,
      startsAt: session.startsAt.toISOString(),
      endsAt: session.endsAt?.toISOString() ?? null,
      doorsOpenAt: session.doorsOpenAt?.toISOString() ?? null,
      status: session.status,
      ticketTypes: publicTicketTypes
        .filter((ticketType) => ticketType.sessionId === session.id)
        .map((ticketType) => ticketType.ticketType),
      salesWindows: tree.salesWindows
        .filter((salesWindow) => salesWindow.sessionId === session.id && salesWindow.endsAt > now)
        .map((salesWindow) => ({
          id: salesWindow.id,
          kind: salesWindow.kind,
          name: salesWindow.name,
          startsAt: salesWindow.startsAt.toISOString(),
          endsAt: salesWindow.endsAt.toISOString(),
          ticketTypeIds: tree.ticketTypeIdsBySalesWindow.get(salesWindow.id) ?? [],
        })),
    })),
  };
}

function toPublicTicketType(
  ticketType: EventTree['ticketTypes'][number],
  tree: EventTree,
  now: Date,
): { sessionId: string; ticketType: PublicTicketTypeDto } {
  const ticketTypeLots = tree.lots.filter((lot) => lot.ticketTypeId === ticketType.id);
  const currentLot = selectCurrentLot(ticketTypeLots, now);
  const session = tree.sessions.find((candidate) => candidate.id === ticketType.sessionId);
  const sessionIsOpen = session?.status === 'scheduled' && session.startsAt > now;
  return {
    sessionId: ticketType.sessionId,
    ticketType: {
      id: ticketType.id,
      name: ticketType.name,
      description: ticketType.description,
      maxPerOrder: ticketType.maxPerOrder,
      halfPriceEnabled: ticketType.halfPriceEnabled,
      currentLot: currentLot
        ? {
            id: currentLot.id,
            name: currentLot.name,
            priceCents: currentLot.priceCents,
            halfPriceCents: currentLot.halfPriceCents,
          }
        : null,
      availability: sessionIsOpen ? availabilityOf(ticketTypeLots, now) : 'not_on_sale',
    },
  };
}

function escapeLikePattern(text: string): string {
  return text.replace(/[\\%_]/g, (character) => `\\${character}`);
}

function toIsoString(value: Date | string | null): string | null {
  if (value === null) return null;
  return new Date(value).toISOString();
}
