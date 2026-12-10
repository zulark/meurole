import { randomUUID } from 'node:crypto';
import { createDb, upsertMembershipPlans } from '@meurole/db';
import { sql } from 'drizzle-orm';
import { inject } from 'vitest';
import { findCurrentMembership } from '../src/modules/membership/membership-lookup.js';
import { MembershipExpirationService } from '../src/modules/membership/membership-expiration.service.js';
import { DbService } from '../src/platform/db/db.service.js';
import { generateCpf } from './support/cpf.js';
import type { FakeBillingWebhookBody } from './support/fake-billing-provider.js';
import { FAKE_WEBHOOK_SIGNATURE } from './support/fake-payment-provider.js';
import { createApi, daysFromNow } from './support/fixtures.js';
import { createTestApp, type TestApp, type TestUser } from './support/test-app.js';

let testApp: TestApp;
let api: ReturnType<typeof createApi>;

beforeAll(async () => {
  const seedHandle = createDb(inject('databaseUrl'), { max: 1 });
  await upsertMembershipPlans(seedHandle.db, {});
  await seedHandle.sql.end();
  testApp = await createTestApp();
  api = createApi(testApp);
});

afterAll(async () => {
  await testApp?.close();
});

async function createMember(prefix = 'membro'): Promise<TestUser> {
  const user = await testApp.createUser(prefix);
  await api.expectStatus(
    api.request(user, 'PUT', '/v1/me/profile', {
      fullName: 'Pessoa Rolezeira',
      cpf: generateCpf(),
    }),
    200,
  );
  return user;
}

async function planId(code: string, interval: 'month' | 'year'): Promise<string> {
  const response = await api.expectStatus(
    api.request(undefined, 'GET', '/v1/membership/plans'),
    200,
  );
  const plan = (response.plans as { id: string; code: string; billingInterval: string }[]).find(
    (item) => item.code === code && item.billingInterval === interval,
  );
  return plan!.id;
}

function sendBillingWebhook(
  body: Omit<FakeBillingWebhookBody, 'id'> & { id?: string },
  signature = FAKE_WEBHOOK_SIGNATURE,
) {
  return testApp.app.inject({
    method: 'POST',
    url: '/v1/webhooks/stripe-billing',
    headers: { 'content-type': 'application/json', 'stripe-signature': signature },
    payload: JSON.stringify({ id: `evt_${randomUUID()}`, ...body }),
  });
}

function subscriptionEvent(
  user: TestUser,
  overrides: Partial<NonNullable<FakeBillingWebhookBody['subscription']>> = {},
  kind: FakeBillingWebhookBody['kind'] = 'subscription_updated',
): Omit<FakeBillingWebhookBody, 'id'> {
  return {
    kind,
    subscription: {
      subscriptionId: `sub_${user.id}`,
      customerId: `cus_${user.id}`,
      status: 'active',
      priceId: 'price_rolezeiro_month',
      userId: user.id,
      currentPeriodStart: new Date().toISOString(),
      currentPeriodEnd: daysFromNow(30),
      cancelAtPeriodEnd: false,
      startedAt: new Date().toISOString(),
      canceledAt: null,
      endedAt: null,
      ...overrides,
    },
  };
}

async function subscribe(user: TestUser, overrides = {}) {
  const response = await sendBillingWebhook(subscriptionEvent(user, overrides));
  expect(response.statusCode, response.body).toBe(200);
  return response.json() as { outcome: string };
}

describe('Clube Rolezeiro', () => {
  it('lista os quatro planos sem login', async () => {
    const response = await api.expectStatus(
      api.request(undefined, 'GET', '/v1/membership/plans'),
      200,
    );
    expect(response.plans).toHaveLength(4);
    expect(response.plans).toContainEqual(
      expect.objectContaining({
        code: 'rolezeiro_mais',
        billingInterval: 'year',
        priceCents: 24_900,
        feeDiscountBasisPoints: 10_000,
        feeDiscountMonthlyTickets: 8,
        feeDiscountOverflowBasisPoints: 5_000,
        membersWindowTicketLimit: 4,
        extendedRefund: true,
      }),
    );
  });

  it('checkout exige perfil com CPF', async () => {
    const user = await testApp.createUser('sem-cpf');
    const body = await api.expectStatus(
      api.request(user, 'POST', '/v1/me/membership/checkout', {
        planId: await planId('rolezeiro', 'month'),
      }),
      422,
    );
    expect(body.code).toBe('profile_incomplete');
  });

  it('checkout devolve a URL do Stripe e guarda o cliente na conta', async () => {
    const user = await createMember();
    const response = await api.expectStatus(
      api.request(user, 'POST', '/v1/me/membership/checkout', {
        planId: await planId('rolezeiro', 'month'),
      }),
      201,
    );
    expect(response.url).toMatch(/^https:\/\/checkout\.stripe\.test\//);
    const request = testApp.billingProvider.checkouts.at(-1)!;
    expect(request).toMatchObject({
      userId: user.id,
      customerId: null,
      priceId: 'price_rolezeiro_month',
    });
    const [account] = await testApp.adminSql`
      select provider_customer_id from app.users where id = ${user.id}`;
    expect(account!.provider_customer_id).toMatch(/^cus_fake_/);
  });

  it('webhook de assinatura ativa a vantagem, deduplica e bloqueia novo checkout', async () => {
    const user = await createMember();
    const event = { id: `evt_${randomUUID()}`, ...subscriptionEvent(user) };
    expect((await sendBillingWebhook(event)).json().outcome).toBe('processed');
    expect((await sendBillingWebhook(event)).json().outcome).toBe('duplicate');

    const mine = await api.expectStatus(api.request(user, 'GET', '/v1/me/membership'), 200);
    expect(mine.membership).toMatchObject({
      status: 'active',
      current: true,
      cancelAtPeriodEnd: false,
      plan: { code: 'rolezeiro', billingInterval: 'month' },
      feeDiscount: { ticketsUsed: 0, monthlyTickets: 6 },
    });
    expect(mine.membership.withdrawalDeadline).not.toBeNull();
    expect(await testApp.drainDomainEvents()).toContain('MembershipActivated');

    const [stored] = await testApp.adminSql`
      select m.cpf_hash = u.cpf_hash as same_cpf
        from app.memberships m join app.users u on u.id = m.user_id
       where m.user_id = ${user.id}`;
    expect(stored!.same_cpf).toBe(true);

    const blocked = await api.expectStatus(
      api.request(user, 'POST', '/v1/me/membership/checkout', {
        planId: await planId('rolezeiro_mais', 'month'),
      }),
      409,
    );
    expect(blocked.code).toBe('membership_already_active');
  });

  it('findCurrentMembership lê plano e uso do teto no contexto da pessoa', async () => {
    const user = await createMember();
    await subscribe(user, { priceId: 'price_rolezeiro_mais_year' });
    const db = testApp.app.get(DbService);
    const current = await db.transaction({ userId: user.id }, (transaction) =>
      findCurrentMembership(transaction, user.id),
    );
    expect(current).toMatchObject({
      status: 'active',
      feeDiscountTicketsUsed: 0,
      plan: {
        code: 'rolezeiro_mais',
        billingInterval: 'year',
        feeDiscountBasisPoints: 10_000,
        membersWindowTicketLimit: 4,
        extendedRefund: true,
      },
    });
    await expect(
      db.transaction({}, (transaction) => findCurrentMembership(transaction, user.id)),
    ).rejects.toThrow();
  });

  it('cobrança recusada mantém a vantagem; cancelamento no provedor encerra', async () => {
    const user = await createMember();
    await subscribe(user);
    await subscribe(user, { status: 'past_due' });
    let mine = await api.expectStatus(api.request(user, 'GET', '/v1/me/membership'), 200);
    expect(mine.membership).toMatchObject({ status: 'past_due', current: true });

    await sendBillingWebhook(
      subscriptionEvent(
        user,
        { status: 'canceled', endedAt: new Date().toISOString() },
        'subscription_deleted',
      ),
    );
    mine = await api.expectStatus(api.request(user, 'GET', '/v1/me/membership'), 200);
    expect(mine.membership).toMatchObject({ status: 'canceled', current: false });

    // Evento antigo que chega atrasado não reabre a assinatura cancelada.
    expect((await subscribe(user)).outcome).toBe('ignored');
    expect(await testApp.drainDomainEvents()).toContain('MembershipCanceled');
  });

  it('portal usa o cliente da conta', async () => {
    const withoutMembership = await createMember();
    await api.expectStatus(api.request(withoutMembership, 'POST', '/v1/me/membership/portal'), 404);

    const user = await createMember();
    await sendBillingWebhook({
      kind: 'checkout_completed',
      userId: user.id,
      customerId: `cus_${user.id}`,
    });
    const portal = await api.expectStatus(
      api.request(user, 'POST', '/v1/me/membership/portal'),
      201,
    );
    expect(portal.url).toContain(`cus_${user.id}`);
  });

  it('arrependimento em 7 dias cancela na hora e devolve; depois do prazo, recusa', async () => {
    const user = await createMember();
    await subscribe(user);
    const canceled = await api.expectStatus(
      api.request(user, 'POST', '/v1/me/membership/cancel'),
      200,
    );
    expect(canceled.membership).toMatchObject({ status: 'canceled', current: false });
    expect(testApp.billingProvider.refunded.map((refund) => refund.subscriptionId)).toContain(
      `sub_${user.id}`,
    );
    expect(testApp.billingProvider.canceled).toContain(`sub_${user.id}`);

    const late = await createMember();
    await subscribe(late, { startedAt: daysFromNow(-10) });
    const refused = await api.expectStatus(
      api.request(late, 'POST', '/v1/me/membership/cancel'),
      422,
    );
    expect(refused.code).toBe('withdrawal_period_over');
  });

  it('renovação e cobrança recusada viram eventos de domínio', async () => {
    const user = await createMember();
    await subscribe(user);
    await testApp.drainDomainEvents();
    await sendBillingWebhook({
      kind: 'invoice_paid',
      subscriptionId: `sub_${user.id}`,
      billingReason: 'subscription_cycle',
    });
    await sendBillingWebhook({ kind: 'invoice_payment_failed', subscriptionId: `sub_${user.id}` });
    const handled = await testApp.drainDomainEvents();
    expect(handled).toEqual(
      expect.arrayContaining(['MembershipRenewed', 'MembershipPaymentFailed']),
    );
  });

  it('job de expiração encerra assinatura vencida sem renovação', async () => {
    const user = await createMember();
    await subscribe(user, {
      currentPeriodEnd: daysFromNow(-3),
      currentPeriodStart: daysFromNow(-33),
    });
    await testApp.app.get(MembershipExpirationService).expireDue();
    const [stored] = await testApp.adminSql`
      select status, ended_at from app.memberships where user_id = ${user.id}`;
    expect(stored!.status).toBe('expired');
    expect(stored!.ended_at).not.toBeNull();
  });

  it('exclusão de conta cancela no provedor e apaga o CPF da assinatura', async () => {
    const user = await createMember();
    await subscribe(user);
    await api.expectStatus(
      api.request(user, 'POST', '/v1/me/deletion', { confirmEmail: user.email }),
      200,
    );
    expect(testApp.billingProvider.canceled).toContain(`sub_${user.id}`);
    const [stored] = await testApp.adminSql`
      select cpf_hash from app.memberships where user_id = ${user.id}`;
    expect(stored!.cpf_hash).toBeNull();
  });

  it('webhook com assinatura inválida responde 400', async () => {
    const response = await sendBillingWebhook({ kind: 'ignored' }, 'assinatura-errada');
    expect(response.statusCode).toBe(400);
  });

  it('a pessoa não lê assinaturas alheias nem escreve na tabela', async () => {
    const owner = await createMember();
    await subscribe(owner);
    const other = await createMember();
    const db = testApp.app.get(DbService);
    const visible = await db.transaction({ userId: other.id }, (transaction) =>
      transaction.execute(sql`select id from app.memberships where user_id = ${owner.id}`),
    );
    expect(visible).toHaveLength(0);
    await expect(
      db.transaction({ userId: owner.id }, (transaction) =>
        transaction.execute(
          sql`update app.memberships set status = 'active' where user_id = ${owner.id}`,
        ),
      ),
    ).rejects.toThrow();
  });
});
