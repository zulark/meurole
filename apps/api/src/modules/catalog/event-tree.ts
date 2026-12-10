import type {
  EventDetailDto,
  EventSummaryDto,
  LotDto,
  SalesWindowDto,
  SessionDto,
  TicketTypeDto,
} from '@meurole/contracts';
import {
  accessCodes,
  accessListEntries,
  eventSessions,
  events,
  lots,
  salesWindows,
  salesWindowTicketTypes,
  ticketTypes,
} from '@meurole/db';
import { asc, count, eq, inArray } from 'drizzle-orm';
import type { DbTransaction } from '../../platform/db/db.service.js';

export type EventRow = typeof events.$inferSelect;
export type SessionRow = typeof eventSessions.$inferSelect;
export type TicketTypeRow = typeof ticketTypes.$inferSelect;
export type LotRow = typeof lots.$inferSelect;
export type SalesWindowRow = typeof salesWindows.$inferSelect;

export interface EventTree {
  event: EventRow;
  sessions: SessionRow[];
  ticketTypes: TicketTypeRow[];
  lots: LotRow[];
  salesWindows: SalesWindowRow[];
  ticketTypeIdsBySalesWindow: Map<string, string[]>;
  accessCodeCountBySalesWindow: Map<string, number>;
  accessListCountBySalesWindow: Map<string, number>;
}

export async function loadEventTree(
  transaction: DbTransaction,
  eventId: string,
  options: { includeAccessCounts: boolean },
): Promise<EventTree | undefined> {
  const [event] = await transaction.select().from(events).where(eq(events.id, eventId));
  if (!event) return undefined;

  const [sessionRows, ticketTypeRows, lotRows, salesWindowRows, windowTicketTypeRows] =
    await Promise.all([
      transaction
        .select()
        .from(eventSessions)
        .where(eq(eventSessions.eventId, eventId))
        .orderBy(asc(eventSessions.startsAt)),
      transaction
        .select()
        .from(ticketTypes)
        .where(eq(ticketTypes.eventId, eventId))
        .orderBy(asc(ticketTypes.sortOrder), asc(ticketTypes.name)),
      transaction.select().from(lots).where(eq(lots.eventId, eventId)).orderBy(asc(lots.sequence)),
      transaction
        .select()
        .from(salesWindows)
        .where(eq(salesWindows.eventId, eventId))
        .orderBy(asc(salesWindows.startsAt)),
      transaction
        .select()
        .from(salesWindowTicketTypes)
        .where(eq(salesWindowTicketTypes.eventId, eventId)),
    ]);

  const ticketTypeIdsBySalesWindow = new Map<string, string[]>();
  for (const row of windowTicketTypeRows) {
    const ticketTypeIds = ticketTypeIdsBySalesWindow.get(row.salesWindowId) ?? [];
    ticketTypeIds.push(row.ticketTypeId);
    ticketTypeIdsBySalesWindow.set(row.salesWindowId, ticketTypeIds);
  }

  const accessCodeCountBySalesWindow = new Map<string, number>();
  const accessListCountBySalesWindow = new Map<string, number>();
  const salesWindowIds = salesWindowRows.map((salesWindow) => salesWindow.id);
  if (options.includeAccessCounts && salesWindowIds.length > 0) {
    const [codeCounts, listCounts] = await Promise.all([
      transaction
        .select({ salesWindowId: accessCodes.salesWindowId, total: count() })
        .from(accessCodes)
        .where(inArray(accessCodes.salesWindowId, salesWindowIds))
        .groupBy(accessCodes.salesWindowId),
      transaction
        .select({ salesWindowId: accessListEntries.salesWindowId, total: count() })
        .from(accessListEntries)
        .where(inArray(accessListEntries.salesWindowId, salesWindowIds))
        .groupBy(accessListEntries.salesWindowId),
    ]);
    for (const row of codeCounts) accessCodeCountBySalesWindow.set(row.salesWindowId, row.total);
    for (const row of listCounts) accessListCountBySalesWindow.set(row.salesWindowId, row.total);
  }

  return {
    event,
    sessions: sessionRows,
    ticketTypes: ticketTypeRows,
    lots: lotRows,
    salesWindows: salesWindowRows,
    ticketTypeIdsBySalesWindow,
    accessCodeCountBySalesWindow,
    accessListCountBySalesWindow,
  };
}

export function nextSessionStartsAt(sessions: SessionRow[], now: Date): string | null {
  const upcoming = sessions
    .filter((session) => session.status === 'scheduled' && session.startsAt >= now)
    .sort((first, second) => first.startsAt.getTime() - second.startsAt.getTime());
  return upcoming[0]?.startsAt.toISOString() ?? null;
}

export function toLotDto(lot: LotRow): LotDto {
  return {
    id: lot.id,
    sequence: lot.sequence,
    name: lot.name,
    priceCents: lot.priceCents,
    halfPriceCents: lot.halfPriceCents,
    quantity: lot.quantity,
    held: lot.held,
    sold: lot.sold,
    startsAt: lot.startsAt?.toISOString() ?? null,
    endsAt: lot.endsAt?.toISOString() ?? null,
  };
}

export function toTicketTypeDto(
  ticketType: TicketTypeRow,
  ticketTypeLots: LotRow[],
): TicketTypeDto {
  return {
    id: ticketType.id,
    name: ticketType.name,
    description: ticketType.description,
    maxPerOrder: ticketType.maxPerOrder,
    halfPriceEnabled: ticketType.halfPriceEnabled,
    sortOrder: ticketType.sortOrder,
    status: ticketType.status,
    lots: ticketTypeLots.map(toLotDto),
  };
}

export function toSalesWindowDto(
  salesWindow: SalesWindowRow,
  ticketTypeIds: string[],
  accessCodeCount = 0,
  accessListCount = 0,
): SalesWindowDto {
  return {
    id: salesWindow.id,
    kind: salesWindow.kind,
    name: salesWindow.name,
    startsAt: salesWindow.startsAt.toISOString(),
    endsAt: salesWindow.endsAt.toISOString(),
    maxTicketsPerUser: salesWindow.maxTicketsPerUser,
    ticketTypeIds,
    accessCodeCount,
    accessListCount,
  };
}

export function toSessionDto(session: SessionRow, tree?: EventTree): SessionDto {
  const sessionTicketTypes =
    tree?.ticketTypes.filter((ticketType) => ticketType.sessionId === session.id) ?? [];
  const sessionSalesWindows =
    tree?.salesWindows.filter((salesWindow) => salesWindow.sessionId === session.id) ?? [];
  return {
    id: session.id,
    startsAt: session.startsAt.toISOString(),
    endsAt: session.endsAt?.toISOString() ?? null,
    doorsOpenAt: session.doorsOpenAt?.toISOString() ?? null,
    status: session.status,
    queueMode: session.queueMode,
    queueAdmitPerMinute: session.queueAdmitPerMinute,
    queueMemberShareBasisPoints: session.queueMemberShareBasisPoints,
    halfPriceQuota: session.halfPriceQuota,
    ticketTypes: sessionTicketTypes.map((ticketType) =>
      toTicketTypeDto(
        ticketType,
        tree!.lots.filter((lot) => lot.ticketTypeId === ticketType.id),
      ),
    ),
    salesWindows: sessionSalesWindows.map((salesWindow) =>
      toSalesWindowDto(
        salesWindow,
        tree!.ticketTypeIdsBySalesWindow.get(salesWindow.id) ?? [],
        tree!.accessCodeCountBySalesWindow.get(salesWindow.id) ?? 0,
        tree!.accessListCountBySalesWindow.get(salesWindow.id) ?? 0,
      ),
    ),
  };
}

export function toEventSummaryDto(event: EventRow, nextSession: string | null): EventSummaryDto {
  return {
    id: event.id,
    title: event.title,
    slug: event.slug,
    status: event.status,
    venueName: event.venueName,
    city: event.city,
    state: event.state,
    nextSessionStartsAt: nextSession,
    createdAt: event.createdAt.toISOString(),
  };
}

export function toEventDetailDto(tree: EventTree, now = new Date()): EventDetailDto {
  const { event } = tree;
  return {
    ...toEventSummaryDto(event, nextSessionStartsAt(tree.sessions, now)),
    description: event.description,
    houseRules: event.houseRules,
    category: event.category,
    coverImageUrl: event.coverImageUrl,
    bannerImageUrl: event.bannerImageUrl,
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
    refundAutoApprove: event.refundAutoApprove,
    publishedAt: event.publishedAt?.toISOString() ?? null,
    canceledAt: event.canceledAt?.toISOString() ?? null,
    sessions: tree.sessions.map((session) => toSessionDto(session, tree)),
  };
}
