import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  pgSchema,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { app } from './app-schema.js';
import { createdAtColumn, updatedAtColumn } from './columns.js';

// auth.users pertence ao Supabase: só é referenciada, nunca criada pelas nossas migrations.
const supabaseAuth = pgSchema('auth');
const supabaseAuthUsers = supabaseAuth.table('users', { id: uuid().primaryKey() });

export const users = app.table(
  'users',
  {
    id: uuid()
      .primaryKey()
      .references(() => supabaseAuthUsers.id, { onDelete: 'cascade' }),
    email: text().notNull(),
    fullName: text(),
    cpfEncrypted: text(),
    cpfHash: text(),
    cpfLastDigits: text(),
    phone: text(),
    birthDate: date({ mode: 'string' }),
    // Cliente no provedor de cobrança (cus_…), reaproveitado entre assinaturas do clube.
    providerCustomerId: text(),
    // Conta excluída a pedido da pessoa: dados pessoais apagados, registros fiscais mantidos.
    deletedAt: timestamp({ withTimezone: true }),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    uniqueIndex('users_cpf_hash_unique')
      .on(table.cpfHash)
      .where(sql`${table.cpfHash} is not null`),
    index('users_email_idx').on(table.email),
  ],
);

export const consentPurposeEnum = app.enum('consent_purpose', [
  'terms_of_use',
  'privacy_policy',
  'marketing',
]);

export const consentSourceEnum = app.enum('consent_source', ['dashboard', 'mobile', 'web']);

// Prova de aceite e de consentimento (LGPD, art. 8º): só recebe inserções.
// Revogar é inserir uma linha com granted = false; o estado vigente é a linha mais recente.
export const userConsents = app.table(
  'user_consents',
  {
    id: uuid().primaryKey(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    purpose: consentPurposeEnum().notNull(),
    version: text().notNull(),
    granted: boolean().notNull(),
    source: consentSourceEnum().notNull(),
    createdAt: createdAtColumn(),
  },
  (table) => [
    index('user_consents_user_purpose_idx').on(table.userId, table.purpose, table.createdAt),
  ],
);
