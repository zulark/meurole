import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { app } from './app-schema.js';
import { createdAtColumn, updatedAtColumn } from './columns.js';
import { organizations } from './organizations.js';

export const eventStatusEnum = app.enum('event_status', ['draft', 'published', 'canceled']);
export const sessionStatusEnum = app.enum('session_status', ['scheduled', 'canceled']);
export const queueModeEnum = app.enum('queue_mode', ['off', 'always']);
export const ticketTypeStatusEnum = app.enum('ticket_type_status', ['active', 'hidden']);
export const salesWindowKindEnum = app.enum('sales_window_kind', [
  'public',
  'code',
  'list',
  'members',
]);
export const accessListIdentifierKindEnum = app.enum('access_list_identifier_kind', [
  'cpf',
  'email',
]);

const organizationIdColumn = () =>
  uuid()
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' });

export const events = app.table(
  'events',
  {
    id: uuid().primaryKey(),
    organizationId: organizationIdColumn(),
    title: text().notNull(),
    slug: text().notNull(),
    description: text(),
    houseRules: text(),
    category: text(),
    coverImageUrl: text(),
    bannerImageUrl: text(),
    venueName: text().notNull(),
    venueAddress: text(),
    city: text().notNull(),
    state: text().notNull(),
    timezone: text().notNull().default('America/Sao_Paulo'),
    minimumAge: integer(),
    status: eventStatusEnum().notNull().default('draft'),
    requiresNominalTickets: boolean().notNull().default(false),
    maxTicketsPerCpf: integer(),
    serviceFeeBasisPoints: integer().notNull().default(0),
    serviceFeeFixedCents: integer().notNull().default(0),
    // Política de reembolso da empresa, além do arrependimento legal (7 dias, até 48 h antes).
    // Prazo nulo = só o arrependimento legal.
    refundDeadlineHours: integer(),
    refundRetentionBasisPoints: integer().notNull().default(0),
    refundFeeRefundable: boolean().notNull().default(false),
    refundAutoApprove: boolean().notNull().default(true),
    // Prazo de reembolso para membros Rolezeiro Mais; nulo = política normal.
    memberRefundDeadlineHours: integer(),
    publishedAt: timestamp({ withTimezone: true }),
    canceledAt: timestamp({ withTimezone: true }),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    // Slug único no catálogo inteiro: é ele que aparece na URL pública do evento.
    uniqueIndex('events_slug_unique').on(table.slug),
    index('events_status_city_idx').on(table.status, table.city),
    check(
      'events_service_fee_non_negative',
      sql`${table.serviceFeeBasisPoints} >= 0 and ${table.serviceFeeFixedCents} >= 0`,
    ),
    check(
      'events_refund_policy_valid',
      sql`(${table.refundDeadlineHours} is null or ${table.refundDeadlineHours} >= 0) and ${table.refundRetentionBasisPoints} between 0 and 10000`,
    ),
    check(
      'events_member_refund_deadline_non_negative',
      sql`${table.memberRefundDeadlineHours} is null or ${table.memberRefundDeadlineHours} >= 0`,
    ),
  ],
);

export const eventSessions = app.table(
  'event_sessions',
  {
    id: uuid().primaryKey(),
    organizationId: organizationIdColumn(),
    eventId: uuid()
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    startsAt: timestamp({ withTimezone: true }).notNull(),
    endsAt: timestamp({ withTimezone: true }),
    doorsOpenAt: timestamp({ withTimezone: true }),
    status: sessionStatusEnum().notNull().default('scheduled'),
    queueMode: queueModeEnum().notNull().default('off'),
    queueAdmitPerMinute: integer().notNull().default(600),
    halfPriceQuota: integer(),
    // Fração de cada lote de admissão reservada à faixa de membros do clube.
    queueMemberShareBasisPoints: integer().notNull().default(0),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    index('event_sessions_event_starts_idx').on(table.eventId, table.startsAt),
    check('event_sessions_admit_rate_positive', sql`${table.queueAdmitPerMinute} > 0`),
    check(
      'event_sessions_member_share_valid',
      sql`${table.queueMemberShareBasisPoints} between 0 and 5000`,
    ),
  ],
);

export const ticketTypes = app.table(
  'ticket_types',
  {
    id: uuid().primaryKey(),
    organizationId: organizationIdColumn(),
    eventId: uuid()
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    sessionId: uuid()
      .notNull()
      .references(() => eventSessions.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    description: text(),
    maxPerOrder: integer().notNull().default(6),
    halfPriceEnabled: boolean().notNull().default(true),
    sortOrder: integer().notNull().default(0),
    status: ticketTypeStatusEnum().notNull().default('active'),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    index('ticket_types_session_idx').on(table.sessionId),
    check('ticket_types_max_per_order_positive', sql`${table.maxPerOrder} > 0`),
  ],
);

// Cada lote tem o próprio estoque; held + sold nunca passa da quantidade (garantido pelo banco).
export const lots = app.table(
  'lots',
  {
    id: uuid().primaryKey(),
    organizationId: organizationIdColumn(),
    eventId: uuid()
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    sessionId: uuid()
      .notNull()
      .references(() => eventSessions.id, { onDelete: 'cascade' }),
    ticketTypeId: uuid()
      .notNull()
      .references(() => ticketTypes.id, { onDelete: 'cascade' }),
    sequence: integer().notNull(),
    name: text().notNull(),
    priceCents: bigint({ mode: 'number' }).notNull(),
    halfPriceCents: bigint({ mode: 'number' }),
    quantity: integer().notNull(),
    held: integer().notNull().default(0),
    sold: integer().notNull().default(0),
    startsAt: timestamp({ withTimezone: true }),
    endsAt: timestamp({ withTimezone: true }),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    uniqueIndex('lots_ticket_type_sequence_unique').on(table.ticketTypeId, table.sequence),
    index('lots_session_idx').on(table.sessionId),
    check(
      'lots_stock_within_quantity',
      sql`${table.held} >= 0 and ${table.sold} >= 0 and ${table.held} + ${table.sold} <= ${table.quantity}`,
    ),
    check(
      'lots_prices_non_negative',
      sql`${table.priceCents} >= 0 and (${table.halfPriceCents} is null or ${table.halfPriceCents} >= 0)`,
    ),
  ],
);

export const salesWindows = app.table(
  'sales_windows',
  {
    id: uuid().primaryKey(),
    organizationId: organizationIdColumn(),
    eventId: uuid()
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    sessionId: uuid()
      .notNull()
      .references(() => eventSessions.id, { onDelete: 'cascade' }),
    kind: salesWindowKindEnum().notNull(),
    name: text().notNull(),
    startsAt: timestamp({ withTimezone: true }).notNull(),
    endsAt: timestamp({ withTimezone: true }).notNull(),
    maxTicketsPerUser: integer(),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    index('sales_windows_session_idx').on(table.sessionId),
    check('sales_windows_period_valid', sql`${table.endsAt} > ${table.startsAt}`),
  ],
);

export const salesWindowTicketTypes = app.table(
  'sales_window_ticket_types',
  {
    salesWindowId: uuid()
      .notNull()
      .references(() => salesWindows.id, { onDelete: 'cascade' }),
    ticketTypeId: uuid()
      .notNull()
      .references(() => ticketTypes.id, { onDelete: 'cascade' }),
    organizationId: organizationIdColumn(),
    eventId: uuid()
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.salesWindowId, table.ticketTypeId] })],
);

export const accessCodes = app.table(
  'access_codes',
  {
    id: uuid().primaryKey(),
    organizationId: organizationIdColumn(),
    salesWindowId: uuid()
      .notNull()
      .references(() => salesWindows.id, { onDelete: 'cascade' }),
    codeHash: text().notNull(),
    maxUses: integer().notNull(),
    usedCount: integer().notNull().default(0),
    createdAt: createdAtColumn(),
  },
  (table) => [
    uniqueIndex('access_codes_window_code_unique').on(table.salesWindowId, table.codeHash),
    check(
      'access_codes_usage_within_limit',
      sql`${table.usedCount} >= 0 and ${table.usedCount} <= ${table.maxUses}`,
    ),
  ],
);

export const accessListEntries = app.table(
  'access_list_entries',
  {
    salesWindowId: uuid()
      .notNull()
      .references(() => salesWindows.id, { onDelete: 'cascade' }),
    identifierHash: text().notNull(),
    identifierKind: accessListIdentifierKindEnum().notNull(),
    organizationId: organizationIdColumn(),
    createdAt: createdAtColumn(),
  },
  (table) => [primaryKey({ columns: [table.salesWindowId, table.identifierHash] })],
);
