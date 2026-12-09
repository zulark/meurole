import { randomUUID } from 'node:crypto';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import postgres, { type Sql } from 'postgres';
import { inject } from 'vitest';
import { AppModule } from '../../src/app.module.js';
import { configureHttpApp, createFastifyAdapter } from '../../src/http-app.js';
import { JWT_KEY_SOURCE } from '../../src/platform/auth/jwt-verifier.js';

export const SUPABASE_URL = 'https://test-project.supabase.co';
const ISSUER = `${SUPABASE_URL}/auth/v1`;
const KEY_ID = 'test-key';

export interface TestUser {
  id: string;
  email: string;
  token: string;
  authorization: { authorization: string };
}

export interface TestApp {
  app: NestFastifyApplication;
  adminSql: Sql;
  createUser: (emailPrefix?: string) => Promise<TestUser>;
  signToken: (
    claims?: Record<string, unknown>,
    options?: { subject?: string; issuer?: string },
  ) => Promise<string>;
  close: () => Promise<void>;
}

export async function createTestApp(): Promise<TestApp> {
  Object.assign(process.env, {
    NODE_ENV: 'test',
    LOG_LEVEL: 'error',
    DATABASE_URL: inject('databaseUrl'),
    REDIS_URL: inject('redisUrl'),
    SUPABASE_URL,
    DATA_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
    DATA_HASH_KEY: Buffer.alloc(32, 9).toString('base64'),
  });

  const signingKeyPair = await generateKeyPair('ES256');
  const publicJwk: JWK = {
    ...(await exportJWK(signingKeyPair.publicKey)),
    kid: KEY_ID,
    alg: 'ES256',
  };

  const testingModule = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(JWT_KEY_SOURCE)
    .useValue(createLocalJWKSet({ keys: [publicJwk] }))
    .compile();

  const app = configureHttpApp(
    testingModule.createNestApplication<NestFastifyApplication>(createFastifyAdapter()),
  );
  await app.init();
  await app.getHttpAdapter().getInstance().ready();

  const adminSql = postgres(inject('databaseUrl'), { max: 2, onnotice: () => {} });

  const signToken: TestApp['signToken'] = (claims = {}, options = {}) =>
    new SignJWT({ role: 'authenticated', ...claims })
      .setProtectedHeader({ alg: 'ES256', kid: KEY_ID })
      .setSubject(options.subject ?? randomUUID())
      .setIssuer(options.issuer ?? ISSUER)
      .setAudience('authenticated')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(signingKeyPair.privateKey);

  // Simula um cadastro no Supabase Auth: linha em auth.users + JWT assinado.
  const createUser = async (emailPrefix = 'usuario'): Promise<TestUser> => {
    const id = randomUUID();
    const email = `${emailPrefix}-${id.slice(0, 8)}@example.com`;
    await adminSql`insert into auth.users (id, email) values (${id}, ${email})`;
    const token = await signToken({ email }, { subject: id });
    return { id, email, token, authorization: { authorization: `Bearer ${token}` } };
  };

  return {
    app,
    adminSql,
    createUser,
    signToken,
    close: async () => {
      await app.close();
      await adminSql.end();
    },
  };
}
