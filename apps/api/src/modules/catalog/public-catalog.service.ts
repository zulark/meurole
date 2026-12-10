import { Injectable } from '@nestjs/common';
import type {
  CatalogCityDto,
  CatalogDayDto,
  CatalogDaysQuery,
  PublicEventDetailDto,
  PublicEventsQuery,
  PublicEventSummaryDto,
  PublicOrganizerDto,
  PublicTicketTypeDto,
} from '@meurole/contracts';
import { eventSessions, events, lots, organizations, ticketTypes } from '@meurole/db';
import { and, desc, eq, gte, ilike, lte, sql, type SQL } from 'drizzle-orm';
import { DbService, type DbTransaction } from '../../platform/db/db.service.js';
import { notFound } from '../../platform/errors/domain-error.js';
import { loadEventTree, nextSessionStartsAt, type EventTree } from './event-tree.js';
import { availabilityOf, selectCurrentLot } from './lot-selection.js';

// Sem usuário no contexto: o RLS só devolve eventos publicados e o que pertence a eles.
const ANONYMOUS = {};
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface EventListingOptions {
  from?: Date;
  to?: Date;
  // Falso inclui eventos sem sessão futura (ex.: favoritos de eventos que já passaram).
  requireUpcoming?: boolean;
  filters?: (SQL | undefined)[];
  // Ordenações extras aplicadas antes da data (ex.: preferência nas sugestões).
  orderFirst?: SQL[];
  sort?: 'date' | 'popular';
  limit: number;
  offset?: number;
}

// Listagem de eventos publicados usada pelo catálogo, pelos favoritos e pelas sugestões.
export async function selectEventSummaries(
  transaction: DbTransaction,
  options: EventListingOptions,
): Promise<{ items: PublicEventSummaryDto[]; total: number }> {
  const from = options.from ?? new Date();
  const upcomingSessionCondition = and(
    eq(eventSessions.eventId, events.id),
    eq(eventSessions.status, 'scheduled'),
    gte(eventSessions.startsAt, from),
    options.to ? lte(eventSessions.startsAt, options.to) : undefined,
  );
  const nextSessionStartsAt = sql<Date | null>`(
    select min(${eventSessions.startsAt}) from ${eventSessions} where ${upcomingSessionCondition}
  )`;
  const activeLotOfEvent = sql`${lots.eventId} = ${events.id} and exists (
    select 1 from ${ticketTypes}
    where ${ticketTypes.id} = ${lots.ticketTypeId} and ${ticketTypes.status} = 'active'
  )`;
  const minPriceCents = sql<number | null>`(
    select min(${lots.priceCents}) from ${lots} where ${activeLotOfEvent}
  )`;
  const soldOut = sql<boolean>`not exists (
    select 1 from ${lots} where ${activeLotOfEvent} and ${lots.held} + ${lots.sold} < ${lots.quantity}
  )`;
  const ticketsSold = sql<number>`coalesce((
    select sum(${lots.sold}) from ${lots} where ${lots.eventId} = ${events.id}
  ), 0)`;

  const where = and(
    eq(events.status, 'published'),
    options.requireUpcoming === false
      ? undefined
      : sql`exists (select 1 from ${eventSessions} where ${upcomingSessionCondition})`,
    ...(options.filters ?? []),
  );
  const ordering = [
    ...(options.orderFirst ?? []),
    ...(options.sort === 'popular' ? [sql`${ticketsSold} desc`] : []),
    sql`${nextSessionStartsAt} asc nulls last`,
    desc(events.publishedAt),
  ];

  const [rows, [totalRow]] = await Promise.all([
    transaction
      .select({
        event: events,
        organizationName: organizations.name,
        organizationSlug: organizations.slug,
        nextSessionStartsAt,
        minPriceCents,
        soldOut,
      })
      .from(events)
      .innerJoin(organizations, eq(organizations.id, events.organizationId))
      .where(where)
      .orderBy(...ordering)
      .limit(options.limit)
      .offset(options.offset ?? 0),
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
      bannerImageUrl: row.event.bannerImageUrl,
      venueName: row.event.venueName,
      city: row.event.city,
      state: row.event.state,
      organizationName: row.organizationName,
      organizationSlug: row.organizationSlug,
      nextSessionStartsAt: toIsoString(row.nextSessionStartsAt),
      minPriceCents: row.minPriceCents === null ? null : Number(row.minPriceCents),
      soldOut: Boolean(row.soldOut),
    })),
    total: totalRow?.total ?? 0,
  };
}

export function locationFilters(query: { city?: string; state?: string }): (SQL | undefined)[] {
  return [
    query.city ? ilike(events.city, escapeLikePattern(query.city)) : undefined,
    query.state ? ilike(events.state, query.state) : undefined,
  ];
}

@Injectable()
export class PublicCatalogService {
  constructor(private readonly db: DbService) {}

  async listEvents(query: PublicEventsQuery): Promise<{
    items: PublicEventSummaryDto[];
    page: number;
    pageSize: number;
    total: number;
  }> {
    return this.db.transaction(ANONYMOUS, async (transaction) => {
      const { items, total } = await selectEventSummaries(transaction, {
        from: query.from ? new Date(query.from) : undefined,
        to: query.to ? new Date(query.to) : undefined,
        filters: [
          ...locationFilters(query),
          query.category ? eq(events.category, query.category) : undefined,
          query.search ? ilike(events.title, `%${escapeLikePattern(query.search)}%`) : undefined,
        ],
        sort: query.sort,
        limit: query.pageSize,
        offset: (query.page - 1) * query.pageSize,
      });
      return { items, page: query.page, pageSize: query.pageSize, total };
    });
  }

  // Cidades com eventos publicados e sessão futura, das que têm mais eventos para as que têm menos.
  async listCities(): Promise<CatalogCityDto[]> {
    return this.db.transaction(ANONYMOUS, async (transaction) => {
      const rows = await transaction
        .select({
          city: sql<string>`min(${events.city})`,
          state: events.state,
          eventCount: sql<number>`count(*)::int`,
        })
        .from(events)
        .where(
          and(
            eq(events.status, 'published'),
            sql`exists (
              select 1 from ${eventSessions}
              where ${eventSessions.eventId} = ${events.id}
                and ${eventSessions.status} = 'scheduled' and ${eventSessions.startsAt} >= now()
            )`,
          ),
        )
        .groupBy(sql`lower(${events.city})`, events.state)
        .orderBy(sql`count(*) desc`, sql`min(${events.city})`);
      return rows;
    });
  }

  // Linha do tempo: quantos eventos têm sessão em cada dia, no fuso do próprio evento.
  async listDays(query: CatalogDaysQuery): Promise<CatalogDayDto[]> {
    const from = query.from ? new Date(query.from) : new Date();
    const to = query.to ? new Date(query.to) : new Date(from.getTime() + 60 * 24 * 3_600_000);
    const localDate = sql<string>`to_char(${eventSessions.startsAt} at time zone ${events.timezone}, 'YYYY-MM-DD')`;
    return this.db.transaction(ANONYMOUS, async (transaction) => {
      const rows = await transaction
        .select({
          date: localDate,
          eventCount: sql<number>`count(distinct ${events.id})::int`,
        })
        .from(eventSessions)
        .innerJoin(events, eq(events.id, eventSessions.eventId))
        .where(
          and(
            eq(events.status, 'published'),
            eq(eventSessions.status, 'scheduled'),
            gte(eventSessions.startsAt, from),
            lte(eventSessions.startsAt, to),
            ...locationFilters(query),
            query.category ? eq(events.category, query.category) : undefined,
          ),
        )
        .groupBy(localDate)
        .orderBy(localDate);
      return rows;
    });
  }

  // Aceita o UUID (links antigos, pedidos, ingressos) ou o slug da URL pública.
  async eventDetail(reference: string): Promise<PublicEventDetailDto> {
    return this.db.transaction(ANONYMOUS, async (transaction) => {
      const eventId = UUID_PATTERN.test(reference)
        ? reference
        : (
            await transaction
              .select({ id: events.id })
              .from(events)
              .where(and(eq(events.slug, reference), eq(events.status, 'published')))
          )[0]?.id;
      const tree = eventId
        ? await loadEventTree(transaction, eventId, { includeAccessCounts: false })
        : undefined;
      if (!tree || tree.event.status !== 'published') {
        throw notFound('event_not_found', 'Evento não encontrado.');
      }
      const [organization] = await transaction
        .select({ name: organizations.name, slug: organizations.slug })
        .from(organizations)
        .where(eq(organizations.id, tree.event.organizationId));
      return toPublicEventDetail(tree, organization ?? { name: '', slug: '' }, new Date());
    });
  }

  // Perfil público da produtora com os eventos que ainda vão acontecer.
  async organizer(slug: string): Promise<PublicOrganizerDto> {
    return this.db.transaction(ANONYMOUS, async (transaction) => {
      const [organization] = await transaction
        .select({
          id: organizations.id,
          name: organizations.name,
          slug: organizations.slug,
          instagramHandle: organizations.instagramHandle,
        })
        .from(organizations)
        .where(and(eq(organizations.slug, slug), eq(organizations.status, 'active')));
      if (!organization) throw notFound('organizer_not_found', 'Produtora não encontrada.');
      const { items, total } = await selectEventSummaries(transaction, {
        filters: [eq(events.organizationId, organization.id)],
        limit: 50,
      });
      return {
        name: organization.name,
        slug: organization.slug,
        instagramHandle: organization.instagramHandle,
        upcomingEventCount: total,
        events: items,
      };
    });
  }
}

export function toPublicEventDetail(
  tree: EventTree,
  organization: { name: string; slug: string },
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
    bannerImageUrl: event.bannerImageUrl,
    venueName: event.venueName,
    city: event.city,
    state: event.state,
    organizationName: organization.name,
    organizationSlug: organization.slug,
    nextSessionStartsAt: nextSessionStartsAt(tree.sessions, now),
    minPriceCents: currentPrices.length > 0 ? Math.min(...currentPrices) : null,
    soldOut:
      publicTicketTypes.length > 0 &&
      publicTicketTypes.every((ticketType) => ticketType.ticketType.availability === 'sold_out'),
    description: event.description,
    houseRules: event.houseRules,
    venueAddress: event.venueAddress,
    timezone: event.timezone,
    minimumAge: event.minimumAge,
    requiresNominalTickets: event.requiresNominalTickets,
    maxTicketsPerCpf: event.maxTicketsPerCpf,
    serviceFeeBasisPoints: event.serviceFeeBasisPoints,
    serviceFeeFixedCents: event.serviceFeeFixedCents,
    refundDeadlineHours: event.refundDeadlineHours,
    refundRetentionBasisPoints: event.refundRetentionBasisPoints,
    refundFeeRefundable: event.refundFeeRefundable,
    sessions: tree.sessions.map((session) => ({
      id: session.id,
      startsAt: session.startsAt.toISOString(),
      endsAt: session.endsAt?.toISOString() ?? null,
      doorsOpenAt: session.doorsOpenAt?.toISOString() ?? null,
      status: session.status,
      queueMode: session.queueMode,
      memberQueueShare: session.queueMemberShareBasisPoints,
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
