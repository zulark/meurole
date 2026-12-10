import { parseEnv } from './env.js';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  SUPABASE_URL: 'https://example.supabase.co',
  DATA_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
  DATA_HASH_KEY: Buffer.alloc(32, 2).toString('base64'),
  ADMISSION_TOKEN_SECRET: Buffer.alloc(32, 3).toString('base64'),
};

describe('parseEnv', () => {
  it('aplica os padrões', () => {
    const env = parseEnv(base);
    expect(env.PORT).toBe(3333);
    expect(env.DB_PREPARE).toBe(false);
    expect(env.REDIS_URL).toBeUndefined();
    expect(env.CORS_ORIGINS).toEqual([]);
  });

  it('REDIS_URL vazio desliga o Redis', () => {
    expect(parseEnv({ ...base, REDIS_URL: '' }).REDIS_URL).toBeUndefined();
    expect(parseEnv({ ...base, REDIS_URL: 'redis://cache:6379' }).REDIS_URL).toBe(
      'redis://cache:6379',
    );
    expect(() => parseEnv({ ...base, REDIS_URL: 'nao-e-url' })).toThrow(/REDIS_URL/);
  });

  it('converte listas e booleanos', () => {
    const env = parseEnv({
      ...base,
      CORS_ORIGINS: 'http://a.com, http://b.com',
      DB_PREPARE: 'true',
    });
    expect(env.CORS_ORIGINS).toEqual(['http://a.com', 'http://b.com']);
    expect(env.DB_PREPARE).toBe(true);
  });

  it('falha listando as variáveis inválidas', () => {
    expect(() => parseEnv({ SUPABASE_URL: 'nao-e-url' })).toThrow(
      /DATABASE_URL[\s\S]*SUPABASE_URL/,
    );
  });

  it('recusa chave publishable do Stripe no servidor', () => {
    expect(() => parseEnv({ ...base, STRIPE_SECRET_KEY: 'pk_test_123' })).toThrow(
      /STRIPE_SECRET_KEY/,
    );
  });
});
