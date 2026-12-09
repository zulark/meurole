import { sql } from 'drizzle-orm';
import { date, index, pgSchema, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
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
