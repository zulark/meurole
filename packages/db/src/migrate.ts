import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

export const migrationsFolder = fileURLToPath(new URL('../drizzle', import.meta.url));

// Precisa de conexão de sessão (direta ou pooler session), nunca do pooler em modo transaction.
export async function runMigrations(url: string): Promise<void> {
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await migrate(drizzle(sql), {
      migrationsFolder,
      migrationsTable: '__drizzle_migrations',
      migrationsSchema: 'app_meta',
    });
  } finally {
    await sql.end();
  }
}
