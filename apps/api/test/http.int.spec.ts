import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import { AppModule } from '../src/app.module.js';
import { configureHttpApp, createFastifyAdapter } from '../src/http-app.js';
import { JWT_KEY_SOURCE } from '../src/platform/auth/jwt-verifier.js';
import { startInfra, type TestInfra } from './support/containers.js';

const SUPABASE_URL = 'https://test-project.supabase.co';
const ISSUER = `${SUPABASE_URL}/auth/v1`;

let infra: TestInfra;
let app: NestFastifyApplication;
let privateKey: Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];

async function signToken(claims: Record<string, unknown> = {}, issuer = ISSUER): Promise<string> {
  return new SignJWT({ role: 'authenticated', email: 'comprador@example.com', ...claims })
    .setProtectedHeader({ alg: 'ES256', kid: 'test-key' })
    .setSubject('6f1c1f5e-0d9a-4a43-9a1e-2f3b4c5d6e7f')
    .setIssuer(issuer)
    .setAudience('authenticated')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(privateKey);
}

beforeAll(async () => {
  infra = await startInfra();
  Object.assign(process.env, {
    NODE_ENV: 'test',
    LOG_LEVEL: 'error',
    DATABASE_URL: infra.databaseUrl,
    REDIS_URL: infra.redisUrl,
    SUPABASE_URL,
  });

  const signingKeyPair = await generateKeyPair('ES256');
  privateKey = signingKeyPair.privateKey;
  const publicJwk: JWK = {
    ...(await exportJWK(signingKeyPair.publicKey)),
    kid: 'test-key',
    alg: 'ES256',
  };

  const testingModule = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(JWT_KEY_SOURCE)
    .useValue(createLocalJWKSet({ keys: [publicJwk] }))
    .compile();

  app = configureHttpApp(
    testingModule.createNestApplication<NestFastifyApplication>(createFastifyAdapter()),
  );
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
});

afterAll(async () => {
  await app?.close();
  await infra?.stop();
});

describe('HTTP', () => {
  it('GET /health/live', async () => {
    const response = await app.inject({ method: 'GET', url: '/health/live' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'up' });
  });

  it('GET /health/ready verifica banco e Redis', async () => {
    const response = await app.inject({ method: 'GET', url: '/health/ready' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'up', checks: { database: 'up', redis: 'up' } });
  });

  it('propaga o x-request-id', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/health/live',
      headers: { 'x-request-id': 'abc-123' },
    });
    expect(response.headers['x-request-id']).toBe('abc-123');
  });

  it('GET /v1/me sem token → 401 no formato ApiError', async () => {
    const response = await app.inject({ method: 'GET', url: '/v1/me' });
    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ code: 'unauthorized', message: 'token ausente' });
    expect(response.json().requestId).toBeTruthy();
  });

  it('GET /v1/me com token de outro emissor → 401', async () => {
    const token = await signToken({}, 'https://outro.supabase.co/auth/v1');
    const response = await app.inject({
      method: 'GET',
      url: '/v1/me',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.statusCode).toBe(401);
  });

  it('GET /v1/me com token válido → claims do usuário', async () => {
    const token = await signToken({ session_id: 's1' });
    const response = await app.inject({
      method: 'GET',
      url: '/v1/me',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      id: '6f1c1f5e-0d9a-4a43-9a1e-2f3b4c5d6e7f',
      email: 'comprador@example.com',
      role: 'authenticated',
      sessionId: 's1',
    });
  });

  it('expõe o OpenAPI em /docs/json', async () => {
    const response = await app.inject({ method: 'GET', url: '/docs/json' });
    expect(response.statusCode).toBe(200);
    const openApiDocument = response.json();
    expect(Object.keys(openApiDocument.paths)).toEqual(
      expect.arrayContaining(['/health/live', '/health/ready', '/v1/me']),
    );
    expect(openApiDocument.components.securitySchemes.bearer).toBeDefined();
  });
});
