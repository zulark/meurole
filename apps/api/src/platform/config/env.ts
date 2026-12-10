import { z } from 'zod';

const booleanFromString = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

const base64Key32Bytes = z.string().refine((value) => Buffer.from(value, 'base64').length === 32, {
  message: 'deve ser uma chave de 32 bytes em base64 (openssl rand -base64 32)',
});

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

  // Opcional: sem Redis a API roda as rotinas e os eventos no próprio processo (uma instância só).
  REDIS_URL: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.url().optional(),
  ),

  SUPABASE_URL: z.url(),
  SUPABASE_JWT_AUDIENCE: z.string().default('authenticated'),
  // Só a API usa: remove o login de quem exclui a conta e grava os fliers no Storage.
  // Nunca vai para o navegador.
  SUPABASE_SECRET_KEY: z.string().startsWith('sb_secret_').optional(),

  SWAGGER_ENABLED: booleanFromString.optional(),

  // Padrão: ligado fora dos testes.
  RATE_LIMIT_ENABLED: booleanFromString.optional(),
  // Segredo compartilhado com o site, que repassa o IP do visitante nas chamadas feitas pelo servidor.
  INTERNAL_API_TOKEN: z.string().min(32).optional(),

  DATA_ENCRYPTION_KEY: base64Key32Bytes,
  DATA_HASH_KEY: base64Key32Bytes,

  STRIPE_SECRET_KEY: z.string().startsWith('rk_').or(z.string().startsWith('sk_')).optional(),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith('whsec_').optional(),
  // Endpoint próprio das assinaturas do clube (/v1/webhooks/stripe-billing).
  STRIPE_BILLING_WEBHOOK_SECRET: z.string().startsWith('whsec_').optional(),
  // Site para onde o Checkout e o portal de assinatura voltam.
  WEB_URL: z.url().default('http://localhost:3000'),

  ADMISSION_TOKEN_SECRET: base64Key32Bytes,
  ORDER_RESERVATION_SECONDS: z.coerce.number().int().min(120).max(3_600).default(600),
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
