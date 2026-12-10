import { currentLegalVersions } from '@meurole/contracts';
import { randomUUID } from 'node:crypto';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import postgres, { type Sql } from 'postgres';
import { inject } from 'vitest';
import { AppModule } from '../../src/app.module.js';
import { configureHttpApp, createFastifyAdapter } from '../../src/http-app.js';
import { DomainEventHandlers } from '../../src/modules/sales/domain-event-handlers.js';
import { PAYMENT_PROVIDER } from '../../src/modules/payments/payment-provider.js';
import { JWT_KEY_SOURCE } from '../../src/platform/auth/jwt-verifier.js';
import { DOMAIN_EVENT_PUBLISHER } from '../../src/platform/outbox/event-publisher.js';
import type { DomainEventType } from '../../src/platform/outbox/domain-events.js';
import { OutboxRelay } from '../../src/platform/outbox/outbox-relay.js';
import { IMAGE_STORAGE } from '../../src/platform/storage/image-storage.js';
import { FakeImageStorage } from './fake-image-storage.js';
import { FakePaymentProvider } from './fake-payment-provider.js';
import { InlineEventPublisher } from './inline-event-publisher.js';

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
  // Por padrão o usuário já aceitou a versão vigente dos termos; acceptedLegal: false simula conta nova.
  createUser: (emailPrefix?: string, options?: { acceptedLegal?: boolean }) => Promise<TestUser>;
  signToken: (
    claims?: Record<string, unknown>,
    options?: { subject?: string; issuer?: string },
  ) => Promise<string>;
  paymentProvider: FakePaymentProvider;
  imageStorage: FakeImageStorage;
  // Roda o relay do outbox e despacha os eventos para os consumidores, como o worker faria.
  drainDomainEvents: () => Promise<DomainEventType[]>;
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
    ADMISSION_TOKEN_SECRET: Buffer.alloc(32, 11).toString('base64'),
  });

  const signingKeyPair = await generateKeyPair('ES256');
  const publicJwk: JWK = {
    ...(await exportJWK(signingKeyPair.publicKey)),
    kid: KEY_ID,
    alg: 'ES256',
  };

  const paymentProvider = new FakePaymentProvider();
  const imageStorage = new FakeImageStorage();
  const eventPublisher = new InlineEventPublisher();
  const testingModule = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(JWT_KEY_SOURCE)
    .useValue(createLocalJWKSet({ keys: [publicJwk] }))
    .overrideProvider(PAYMENT_PROVIDER)
    .useValue(paymentProvider)
    .overrideProvider(IMAGE_STORAGE)
    .useValue(imageStorage)
    .overrideProvider(DOMAIN_EVENT_PUBLISHER)
    .useValue(eventPublisher)
    .compile();

  const app = configureHttpApp(
    testingModule.createNestApplication<NestFastifyApplication>(createFastifyAdapter(), {
      rawBody: true,
    }),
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
  const createUser = async (
    emailPrefix = 'usuario',
    { acceptedLegal = true }: { acceptedLegal?: boolean } = {},
  ): Promise<TestUser> => {
    const id = randomUUID();
    const email = `${emailPrefix}-${id.slice(0, 8)}@example.com`;
    await adminSql`insert into auth.users (id, email) values (${id}, ${email})`;
    if (acceptedLegal) {
      await adminSql`insert into app.users (id, email) values (${id}, ${email})`;
      const acceptedVersions = {
        terms_of_use: currentLegalVersions.termsOfUse,
        privacy_policy: currentLegalVersions.privacyPolicy,
      };
      for (const [purpose, version] of Object.entries(acceptedVersions))
        await adminSql`
          insert into app.user_consents (id, user_id, purpose, version, granted, source)
          values (${randomUUID()}, ${id}, ${purpose}, ${version}, true, 'mobile')`;
    }
    const token = await signToken({ email }, { subject: id });
    return { id, email, token, authorization: { authorization: `Bearer ${token}` } };
  };

  const drainDomainEvents = async (): Promise<DomainEventType[]> => {
    const relay = app.get(OutboxRelay);
    const handlers = app.get(DomainEventHandlers);
    const handled: DomainEventType[] = [];
    for (;;) {
      await relay.relayBatch();
      const events = eventPublisher.takeAll();
      if (events.length === 0) return handled;
      for (const event of events) {
        await handlers.handle(event.type, event.payload);
        handled.push(event.type);
      }
    }
  };

  return {
    app,
    adminSql,
    createUser,
    signToken,
    paymentProvider,
    imageStorage,
    drainDomainEvents,
    close: async () => {
      await app.close();
      await adminSql.end();
    },
  };
}
