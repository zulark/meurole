import { runMigrations } from '@meurole/db';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { RedisContainer, type StartedRedisContainer } from '@testcontainers/redis';
import postgres from 'postgres';

export interface TestInfra {
  postgresContainer: StartedPostgreSqlContainer;
  redisContainer: StartedRedisContainer;
  databaseUrl: string;
  redisUrl: string;
  stop: () => Promise<void>;
}

// Papéis que o Supabase cria; existem aqui para testar que as migrations os bloqueiam.
const SUPABASE_ROLES = ['anon', 'authenticated', 'service_role'];

export async function startInfra(): Promise<TestInfra> {
  const [postgresContainer, redisContainer] = await Promise.all([
    new PostgreSqlContainer('postgres:17-alpine').start(),
    new RedisContainer('redis:8-alpine').start(),
  ]);

  const databaseUrl = postgresContainer.getConnectionUri();
  const sql = postgres(databaseUrl, { max: 1, onnotice: () => {} });
  for (const roleName of SUPABASE_ROLES) await sql.unsafe(`create role ${roleName} nologin`);
  // Stub do schema do Supabase Auth: as migrations referenciam auth.users.
  await sql.unsafe(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
  `);
  await sql.end();

  await runMigrations(databaseUrl);

  return {
    postgresContainer,
    redisContainer,
    databaseUrl,
    redisUrl: redisContainer.getConnectionUrl(),
    stop: async () => {
      await Promise.all([postgresContainer.stop(), redisContainer.stop()]);
    },
  };
}
