import { index, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { app } from './app-schema.js';
import { createdAtColumn, updatedAtColumn } from './columns.js';
import { users } from './identity.js';

export const organizationRoleEnum = app.enum('organization_role', [
  'owner',
  'admin',
  'finance',
  'operator',
]);

export const organizationStatusEnum = app.enum('organization_status', ['active', 'suspended']);

export const organizations = app.table(
  'organizations',
  {
    id: uuid().primaryKey(),
    name: text().notNull(),
    slug: text().notNull(),
    document: text(),
    instagramHandle: text(),
    status: organizationStatusEnum().notNull().default('active'),
    stripeAccountId: text(),
    createdBy: uuid()
      .notNull()
      .references(() => users.id),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (table) => [uniqueIndex('organizations_slug_unique').on(table.slug)],
);

export const organizationMembers = app.table(
  'organization_members',
  {
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: organizationRoleEnum().notNull(),
    createdAt: createdAtColumn(),
  },
  (table) => [
    primaryKey({ columns: [table.organizationId, table.userId] }),
    index('organization_members_user_idx').on(table.userId),
  ],
);

export const organizationInvites = app.table(
  'organization_invites',
  {
    id: uuid().primaryKey(),
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    email: text().notNull(),
    role: organizationRoleEnum().notNull(),
    tokenHash: text().notNull(),
    invitedBy: uuid()
      .notNull()
      .references(() => users.id),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    acceptedAt: timestamp({ withTimezone: true }),
    createdAt: createdAtColumn(),
  },
  (table) => [
    uniqueIndex('organization_invites_token_hash_unique').on(table.tokenHash),
    index('organization_invites_email_idx').on(table.email),
    index('organization_invites_organization_idx').on(table.organizationId),
  ],
);
