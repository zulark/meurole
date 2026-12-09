import { z } from 'zod';

const booleanFromString = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3333),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((commaSeparatedOrigins) =>
      commaSeparatedOrigins
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),

  DATABASE_URL: z.url(),
  DB_POOL_MAX: z.coerce.number().int().positive().default(10),
  DB_PREPARE: booleanFromString.default(false),
  DB_STATEMENT_TIMEOUT_MS: z.coerce.number().int().positive().default(5_000),

  REDIS_URL: z.url().default('redis://localhost:6379'),

  SUPABASE_URL: z.url(),
  SUPABASE_JWT_AUDIENCE: z.string().default('authenticated'),

  SWAGGER_ENABLED: booleanFromString.optional(),

  STRIPE_SECRET_KEY: z.string().startsWith('rk_').or(z.string().startsWith('sk_')).optional(),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined> = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const issueLines = result.error.issues.map(
      (issue) => `  - ${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Variáveis de ambiente inválidas:\n${issueLines.join('\n')}`);
  }
  return result.data;
}
