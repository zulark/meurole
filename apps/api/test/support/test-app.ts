import { currentLegalVersions } from '@meurole/contracts';
import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import postgres, { type Sql } from 'postgres';
import { inject } from 'vitest';
import { AppModule } from '../../src/app.module.js';
import { configureHttpApp, createFastifyAdapter } from '../../src/http-app.js';
import { DomainEventHandlers } from '../../src/modules/sales/domain-event-handlers.js';
import { BILLING_PROVIDER } from '../../src/modules/payments/billing-provider.js';
import { PAYMENT_PROVIDER } from '../../src/modules/payments/payment-provider.js';
import { JWT_KEY_SOURCE } from '../../src/platform/auth/jwt-verifier.js';
import { DOMAIN_EVENT_PUBLISHER } from '../../src/platform/outbox/event-publisher.js';
import type { DomainEventType } from '../../src/platform/outbox/domain-events.js';
import { OutboxRelay } from '../../src/platform/outbox/outbox-relay.js';
import { IMAGE_STORAGE } from '../../src/platform/storage/image-storage.js';
import { FakeBillingProvider } from './fake-billing-provider.js';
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
  billingProvider: FakeBillingProvider;
  imageStorage: FakeImageStorage;
  // Com Redis: roda o relay do outbox e despacha os eventos para os consumidores, como o worker
  // faria. Sem Redis: espera o agendador do próprio app entregar os eventos criados por este app.
  drainDomainEvents: () => Promise<DomainEventType[]>;
  close: () => Promise<void>;
}

export interface TestAppOptions {
  // false sobe a API sem Redis: rotinas no agendador do processo e eventos entregues na hora.
  redis?: boolean;
}

export async function createTestApp({ redis = true }: TestAppOptions = {}): Promise<TestApp> {
  Object.assign(process.env, {
    NODE_ENV: 'test',
    LOG_LEVEL: 'error',
    DATABASE_URL: inject('databaseUrl'),
    REDIS_URL: redis ? inject('redisUrl') : '',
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
  const billingProvider = new FakeBillingProvider();
  const imageStorage = new FakeImageStorage();
  const eventPublisher = new InlineEventPublisher();
  const testingModuleBuilder = Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(JWT_KEY_SOURCE)
    .useValue(createLocalJWKSet({ keys: [publicJwk] }))
    .overrideProvider(PAYMENT_PROVIDER)
    .useValue(paymentProvider)
    .overrideProvider(BILLING_PROVIDER)
    .useValue(billingProvider)
    .overrideProvider(IMAGE_STORAGE)
    .useValue(imageStorage);
  if (redis) {
    testingModuleBuilder.overrideProvider(DOMAIN_EVENT_PUBLISHER).useValue(eventPublisher);
  }
  const testingModule = await testingModuleBuilder.compile();

  const adminSql = postgres(inject('databaseUrl'), { max: 2, onnotice: () => {} });

  // Sem Redis o agendador entrega os eventos sozinho; o teste só registra o que foi tratado.
  const handledInBackground: DomainEventType[] = [];
  const [outboxBeforeBoot] = await adminSql`
    select coalesce(max(id), 0)::text as last_id from app.outbox_events`;
  const lastOutboxIdBeforeBoot = outboxBeforeBoot!.last_id as string;
  if (!redis) {
    const handlers = testingModule.get(DomainEventHandlers);
    const handle = handlers.handle.bind(handlers);
    handlers.handle = async (type, payload) => {
      await handle(type, payload);
      handledInBackground.push(type);
    };
  }

  const app = configureHttpApp(
    testingModule.createNestApplication<NestFastifyApplication>(createFastifyAdapter(), {
      rawBody: true,
    }),
  );
  await app.init();
  await app.getHttpAdapter().getInstance().ready();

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

  const waitForBackgroundDelivery = async (): Promise<DomainEventType[]> => {
    const deadline = Date.now() + 15_000;
    for (;;) {
      const [outbox] = await adminSql`
        select count(*)::int as pending from app.outbox_events
        where published_at is null and id > ${lastOutboxIdBeforeBoot}`;
      const pending = outbox!.pending as number;
      if (pending === 0) return handledInBackground.splice(0, handledInBackground.length);
      if (Date.now() > deadline) throw new Error(`${pending} eventos do outbox não entregues`);
      await sleep(100);
    }
  };

  const drainDomainEvents = async (): Promise<DomainEventType[]> => {
    if (!redis) return waitForBackgroundDelivery();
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
    billingProvider,
    imageStorage,
    drainDomainEvents,
    close: async () => {
      await app.close();
      await adminSql.end();
    },
  };
}
