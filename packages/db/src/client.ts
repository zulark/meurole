import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres, { type Sql } from 'postgres';
import * as schema from './schema/index.js';

export type Schema = typeof schema;
export type Database = PostgresJsDatabase<Schema>;

export interface CreateDbOptions {
  max?: number;
  // false para o pooler em modo transaction (Supavisor :6543), que não suporta prepared statements
  prepare?: boolean;
  statementTimeoutMs?: number;
  applicationName?: string;
}

export interface DbHandle {
  sql: Sql;
  db: Database;
}

export function createDb(url: string, options: CreateDbOptions = {}): DbHandle {
  const sql = postgres(url, {
    max: options.max ?? 10,
    prepare: options.prepare ?? false,
    idle_timeout: 20,
    connect_timeout: 10,
    connection: {
      application_name: options.applicationName ?? 'meurole',
      statement_timeout: options.statementTimeoutMs ?? 5_000,
    },
    onnotice: () => {},
  });
  const db = drizzle(sql, { schema, casing: 'snake_case' });
  return { sql, db };
}
