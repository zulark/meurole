import { sql } from 'drizzle-orm';
import {
  bigint,
  index,
  integer,
  jsonb,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { app } from './app-schema.js';

const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

export const outboxEvents = app.table(
  'outbox_events',
  {
    id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    aggregate: text().notNull(),
    aggregateId: uuid().notNull(),
    type: text().notNull(),
    payload: jsonb().notNull(),
    attempts: integer().notNull().default(0),
    publishedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (table) => [
    index('outbox_events_unpublished_idx')
      .on(table.id)
      .where(sql`${table.publishedAt} is null`),
  ],
);

export const idempotencyKeys = app.table(
  'idempotency_keys',
  {
    userId: uuid().notNull(),
    key: text().notNull(),
    route: text().notNull(),
    requestHash: text().notNull(),
    status: text({ enum: ['in_progress', 'completed'] }).notNull(),
    responseCode: integer(),
    responseBody: jsonb(),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.key] }),
    index('idempotency_keys_created_at_idx').on(table.createdAt),
  ],
);

export const auditLog = app.table(
  'audit_log',
  {
    id: uuid().primaryKey(),
    organizationId: uuid(),
    actorUserId: uuid(),
    action: text().notNull(),
    entity: text().notNull(),
    entityId: text(),
    diff: jsonb(),
    ip: text(),
    createdAt: createdAt(),
  },
  (table) => [index('audit_log_org_created_idx').on(table.organizationId, table.createdAt)],
);
