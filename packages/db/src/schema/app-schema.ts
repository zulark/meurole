import { pgSchema } from 'drizzle-orm/pg-core';

// Schema fora da Data API do Supabase e sem grants para anon/authenticated.
export const app = pgSchema('app');
