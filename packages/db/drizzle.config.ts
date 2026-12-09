import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema/index.ts',
  out: './drizzle',
  schemaFilter: ['app'],
  casing: 'snake_case',
  migrations: {
    table: '__drizzle_migrations',
    schema: 'app_meta',
  },
  dbCredentials: {
    url: process.env.DATABASE_DIRECT_URL ?? '',
  },
  strict: true,
  verbose: true,
});
