import { randomUUID } from 'node:crypto';
import { createDb, upsertMembershipPlans } from '@meurole/db';
import { inject } from 'vitest';
import { OrderExpirationService } from '../src/modules/sales/order-expiration.service.js';
import { generateCpf } from './support/cpf.js';
import type { FakeBillingWebhookBody } from './support/fake-billing-provider.js';
import { FAKE_WEBHOOK_SIGNATURE } from './support/fake-payment-provider.js';
import { createApi, daysFromNow, type PublishedEvent } from './support/fixtures.js';
import { createPurchaseHelpers, type TicketRequest } from './support/purchases.js';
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

beforeEach(() => {
  testApp.paymentProvider.nextRefundStatus = 'pending';
  testApp.paymentProvider.failNextRefundCall = false;
  testApp.paymentProvider.refuseNextRefundWith = null;
});

const { createBuyer, orderRequest, organizer, buyAndPay } = createPurchaseHelpers(() => testApp);

// Taxa de 10% sobre o 1º lote de R$ 100: R$ 10 por ingresso, para as contas ficarem redondas.
const FEE_EVENT = { serviceFeeBasisPoints: 1_000, serviceFeeFixedCents: 0 };
const FULL_FEE = 1_000;

type PlanPrice =
  | 'price_rolezeiro_month'
  | 'price_rolezeiro_year'
  | 'price_rolezeiro_mais_month'
  | 'price_rolezeiro_mais_year';

async function subscribe(user: TestUser, priceId: PlanPrice = 'price_rolezeiro_month') {
  const body: FakeBillingWebhookBody = {
    id: `evt_${randomUUID()}`,
    kind: 'subscription_updated',
    subscription: {
      subscriptionId: `sub_${user.id}`,
      customerId: `cus_${user.id}`,
      status: 'active',
      priceId,
      userId: user.id,
      currentPeriodStart: new Date().toISOString(),
      currentPeriodEnd: daysFromNow(30),
      cancelAtPeriodEnd: false,
      startedAt: new Date().toISOString(),
      canceledAt: null,
      endedAt: null,
    },
  };
  const response = await testApp.app.inject({
    method: 'POST',
    url: '/v1/webhooks/stripe-billing',
    headers: { 'content-type': 'application/json', 'stripe-signature': FAKE_WEBHOOK_SIGNATURE },
    payload: JSON.stringify(body),
  });
  expect(response.statusCode, response.body).toBe(200);
  expect(response.json().outcome).toBe('processed');
  await testApp.drainDomainEvents();
}

async function createMember(priceId?: PlanPrice) {
  const member = await createBuyer('membro');
  await subscribe(member, priceId);
  return member;
}

async function membershipIdOf(user: TestUser): Promise<string> {
  const [row] = await testApp.adminSql`select id from app.memberships where user_id = ${user.id}`;
  return row!.id as string;
}

// Uso das cotas do clube no mês (teto de desconto) e no ano (aniversário) correntes em São Paulo.
async function monthlyCapUsed(membershipId: string): Promise<number> {
  const [row] = await testApp.adminSql`
    select coalesce(sum(used), 0)::int as used from app.quota_counters
     where scope = 'member_fee_month' and scope_id = ${membershipId}
       and subject = to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM')`;
  return row!.used as number;
}

async function birthdayUsed(membershipId: string): Promise<number> {
  const [row] = await testApp.adminSql`
    select coalesce(sum(used), 0)::int as used from app.quota_counters
     where scope = 'member_birthday' and scope_id = ${membershipId}
       and subject = to_char(now() at time zone 'America/Sao_Paulo', 'YYYY')`;
  return row!.used as number;
}

async function orderMembershipId(orderId: string): Promise<string | null> {
  const [row] = await testApp.adminSql`select membership_id from app.orders where id = ${orderId}`;
  return (row!.membership_id as string | null) ?? null;
}

async function feeDiscountKinds(orderId: string): Promise<(string | null)[]> {
  const rows = await testApp.adminSql`
    select fee_discount_kind from app.order_items where order_id = ${orderId} order by id`;
  return rows.map((row) => (row.fee_discount_kind as string | null) ?? null);
}

// A janela de membros nasce como pública pelo painel e vira "members" direto no banco, para o
// teste do pedido não depender do formulário do catálogo.
async function makeMembersWindow(published: PublishedEvent, maxTicketsPerUser: number | null) {
  await testApp.adminSql`
    update app.sales_windows set kind = 'members', max_tickets_per_user = ${maxTicketsPerUser}
     where id = ${published.salesWindowId}`;
}

function nominalTickets(published: PublishedEvent, count: number): TicketRequest[] {
  return Array.from({ length: count }, (_, index) => ({
    ticketTypeId: published.ticketTypeId,
    holder: { name: `Portador ${index + 1}`, cpf: generateCpf() },
  }));
}

function cancelOrder(buyer: TestUser, orderId: string) {
  return api.expectStatus(api.request(buyer, 'POST', `/v1/orders/${orderId}/cancel`), 201);
}

async function expireOrder(orderId: string) {
  await testApp.adminSql`update app.orders set expires_at = now() - interval '1 second' where id = ${orderId}`;
  await testApp.app.get(OrderExpirationService).expireDue();
}

describe('pré-venda de membros', () => {
  it('sem assinatura vigente é recusada com 403', async () => {
    const { published } = await organizer({ event: FEE_EVENT });
    await makeMembersWindow(published, null);
    const buyer = await createBuyer();

    const body = await api.expectStatus(
      orderRequest(buyer, published, nominalTickets(published, 1)),
      403,
    );
    expect(body.code).toBe('membership_required');
  });

  it('membro compra com titular em cada ingresso, até o limite do plano', async () => {
    const { published } = await organizer({ event: FEE_EVENT });
    await makeMembersWindow(published, null);
    const member = await createMember('price_rolezeiro_month');

    const withoutHolder = await api.expectStatus(orderRequest(member, published), 422);
    expect(withoutHolder.code).toBe('holder_required');

    const order = await api.expectStatus(
      orderRequest(member, published, nominalTickets(published, 2)),
      201,
    );
    expect(order.items).toHaveLength(2);
    expect(await orderMembershipId(order.id)).toBe(await membershipIdOf(member));

    // Rolezeiro: 2 ingressos por pessoa na pré-venda.
    const overLimit = await api.expectStatus(
      orderRequest(member, published, nominalTickets(published, 1)),
      409,
    );
    expect(overLimit.code).toBe('window_limit_exceeded');
  });

  it('vale o menor entre o limite da janela e o do plano', async () => {
    const { published } = await organizer({ event: FEE_EVENT });
    await makeMembersWindow(published, 3);
    const member = await createMember('price_rolezeiro_mais_month');

    // Mais permite 4, a janela permite 3.
    const tooMany = await api.expectStatus(
      orderRequest(member, published, nominalTickets(published, 4)),
      409,
    );
    expect(tooMany.code).toBe('window_limit_exceeded');
    await api.expectStatus(orderRequest(member, published, nominalTickets(published, 3)), 201);
  });

  it('cancelar devolve o limite da pré-venda', async () => {
    const { published } = await organizer({ event: FEE_EVENT });
    await makeMembersWindow(published, null);
    const member = await createMember('price_rolezeiro_month');

    const order = await api.expectStatus(
      orderRequest(member, published, nominalTickets(published, 2)),
      201,
    );
    await cancelOrder(member, order.id);
    await api.expectStatus(orderRequest(member, published, nominalTickets(published, 2)), 201);
  });
});

describe('desconto do clube na taxa', () => {
  it('Rolezeiro paga metade da taxa; quem não é membro paga a taxa cheia', async () => {
    const { published } = await organizer({ event: FEE_EVENT });
    const member = await createMember('price_rolezeiro_month');
    const buyer = await createBuyer();

    const memberOrder = await api.expectStatus(
      orderRequest(member, published, [
        { ticketTypeId: published.ticketTypeId },
        { ticketTypeId: published.ticketTypeId },
      ]),
      201,
    );
    expect(memberOrder).toMatchObject({
      subtotalCents: 20_000,
      feesCents: 1_000,
      feeDiscountCents: 1_000,
      totalCents: 21_000,
    });
    expect(memberOrder.items[0]).toMatchObject({ feeCents: 500, feeDiscountCents: 500 });
    expect(await feeDiscountKinds(memberOrder.id)).toEqual(['member_month', 'member_month']);
    expect(await orderMembershipId(memberOrder.id)).toBe(await membershipIdOf(member));
    expect(await monthlyCapUsed(await membershipIdOf(member))).toBe(2);

    const publicOrder = await api.expectStatus(orderRequest(buyer, published), 201);
    expect(publicOrder).toMatchObject({ feesCents: FULL_FEE, feeDiscountCents: 0 });
    expect(await orderMembershipId(publicOrder.id)).toBeNull();
  });

  it('ingresso grátis não gasta o teto mensal', async () => {
    const { published } = await organizer({
      event: FEE_EVENT,
      lots: [{ name: 'Cortesia', priceCents: 0, quantity: 10 }],
    });
    const member = await createMember('price_rolezeiro_month');

    const order = await api.expectStatus(orderRequest(member, published), 201);
    expect(order).toMatchObject({ feesCents: 0, feeDiscountCents: 0 });
    expect(await orderMembershipId(order.id)).toBeNull();
    expect(await monthlyCapUsed(await membershipIdOf(member))).toBe(0);
  });

  it('teto mensal sob concorrência: exatamente 6 ingressos com desconto', async () => {
    // Um evento por pedido: a única linha disputada pelos pedidos é a do teto mensal.
    const events = await Promise.all(
      Array.from({ length: 10 }, () => organizer({ event: FEE_EVENT })),
    );
    const member = await createMember('price_rolezeiro_month');

    const responses = await Promise.all(
      events.map(({ published }) => orderRequest(member, published)),
    );
    for (const response of responses) expect(response.statusCode, response.body).toBe(201);
    const fees = responses
      .map((response) => response.json().feesCents as number)
      .sort((left, right) => left - right);
    // Rolezeiro: 6 ingressos por mês com 50%; depois do teto, taxa cheia.
    expect(fees).toEqual([...Array(6).fill(500), ...Array(4).fill(FULL_FEE)]);
    expect(await monthlyCapUsed(await membershipIdOf(member))).toBe(6);
  });

  it('Mais: depois do teto o desconto cai para 50%', async () => {
    const { published } = await organizer({ event: FEE_EVENT });
    const member = await createMember('price_rolezeiro_mais_month');
    const membershipId = await membershipIdOf(member);
    await testApp.adminSql`
      insert into app.quota_counters (scope, scope_id, subject, used)
      values ('member_fee_month', ${membershipId},
              to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM'), 7)`;

    const order = await api.expectStatus(
      orderRequest(member, published, [
        { ticketTypeId: published.ticketTypeId },
        { ticketTypeId: published.ticketTypeId },
      ]),
      201,
    );
    // Um ingresso ainda cabe no teto de 8 (taxa zero); o outro recebe 50%.
    expect(order).toMatchObject({ feesCents: 500, feeDiscountCents: 1_500 });
    expect((await feeDiscountKinds(order.id)).sort()).toEqual(['member_month', 'member_overflow']);
    expect(await monthlyCapUsed(membershipId)).toBe(8);

    // Cancelar devolve só a unidade que entrou no teto.
    await cancelOrder(member, order.id);
    expect(await monthlyCapUsed(membershipId)).toBe(7);
  });

  it('pedido cancelado ou expirado antes do pagamento devolve o teto mensal', async () => {
    const { published } = await organizer({ event: FEE_EVENT });
    const member = await createMember('price_rolezeiro_month');
    const membershipId = await membershipIdOf(member);

    const canceled = await api.expectStatus(
      orderRequest(member, published, [
        { ticketTypeId: published.ticketTypeId },
        { ticketTypeId: published.ticketTypeId },
      ]),
      201,
    );
    expect(await monthlyCapUsed(membershipId)).toBe(2);
    await cancelOrder(member, canceled.id);
    expect(await monthlyCapUsed(membershipId)).toBe(0);

    const expired = await api.expectStatus(orderRequest(member, published), 201);
    expect(await monthlyCapUsed(membershipId)).toBe(1);
    await expireOrder(expired.id);
    expect(await monthlyCapUsed(membershipId)).toBe(0);
  });

  it('aniversário: pedido inteiro com taxa zero, sem gastar o teto, uma vez por ano', async () => {
    const { published } = await organizer({ event: FEE_EVENT });
    const member = await createMember('price_rolezeiro_month');
    const membershipId = await membershipIdOf(member);
    await testApp.adminSql`
      update app.users
         set birth_date = make_date(1995, extract(month from now() at time zone 'America/Sao_Paulo')::int, 1)
       where id = ${member.id}`;

    const birthday = await api.expectStatus(
      orderRequest(member, published, [
        { ticketTypeId: published.ticketTypeId },
        { ticketTypeId: published.ticketTypeId },
        { ticketTypeId: published.ticketTypeId },
      ]),
      201,
    );
    expect(birthday).toMatchObject({ feesCents: 0, feeDiscountCents: 3 * FULL_FEE });
    expect(await feeDiscountKinds(birthday.id)).toEqual([
      'member_birthday',
      'member_birthday',
      'member_birthday',
    ]);
    expect(await orderMembershipId(birthday.id)).toBe(membershipId);
    expect(await birthdayUsed(membershipId)).toBe(1);
    expect(await monthlyCapUsed(membershipId)).toBe(0);

    // Segundo pedido no mesmo ano: volta o desconto mensal (não cumulativo).
    const second = await api.expectStatus(orderRequest(member, published), 201);
    expect(second).toMatchObject({ feesCents: 500, feeDiscountCents: 500 });
    expect(await monthlyCapUsed(membershipId)).toBe(1);

    // Cancelar o pedido de aniversário antes de pagar devolve o benefício.
    await cancelOrder(member, birthday.id);
    expect(await birthdayUsed(membershipId)).toBe(0);
    expect(await monthlyCapUsed(membershipId)).toBe(1);
  });
});

describe('reembolso de pedido de membro', () => {
  const ORGANIZER_POLICY = {
    refundDeadlineHours: 72,
    refundRetentionBasisPoints: 1_000,
    refundFeeRefundable: false,
    refundAutoApprove: true,
  };

  async function movePaymentBack(orderId: string, days: number) {
    await testApp.adminSql`update app.orders set paid_at = now() - make_interval(days => ${days}) where id = ${orderId}`;
  }

  function refundQuote(buyer: TestUser, orderId: string) {
    return api.expectStatus(api.request(buyer, 'GET', `/v1/orders/${orderId}/refund-quote`), 200);
  }

  it('a taxa volta para o membro mesmo com política que não devolve taxa; o teto não volta', async () => {
    const { published } = await organizer({ event: { ...FEE_EVENT, ...ORGANIZER_POLICY } });
    const member = await createMember('price_rolezeiro_month');
    const membershipId = await membershipIdOf(member);
    const buyer = await createBuyer();

    const { order: memberOrder } = await buyAndPay(member, published);
    const { order: publicOrder } = await buyAndPay(buyer, published);
    await movePaymentBack(memberOrder.id, 10);
    await movePaymentBack(publicOrder.id, 10);

    // Retenção de 10% sobre R$ 100; o membro recebe também a taxa cobrada (R$ 5).
    expect(await refundQuote(member, memberOrder.id)).toMatchObject({
      eligible: true,
      basis: 'organizer_policy',
      totalCents: 9_000 + 500,
    });
    expect(await refundQuote(buyer, publicOrder.id)).toMatchObject({
      eligible: true,
      totalCents: 9_000,
    });

    const refund = await api.expectStatus(
      api.request(
        member,
        'POST',
        `/v1/orders/${memberOrder.id}/refunds`,
        {},
        {
          'idempotency-key': randomUUID(),
        },
      ),
      201,
    );
    expect(refund).toMatchObject({ status: 'approved', amountCents: 9_500 });
    expect(await monthlyCapUsed(membershipId)).toBe(1);
  });

  it('Mais: prazo de membro do evento vale além do prazo normal', async () => {
    const { published } = await organizer({
      event: { ...FEE_EVENT, ...ORGANIZER_POLICY, refundDeadlineHours: 24 * 7 },
    });
    await testApp.adminSql`
      update app.events set member_refund_deadline_hours = 24 where id = ${published.eventId}`;
    const mais = await createMember('price_rolezeiro_mais_month');
    const rolezeiro = await createMember('price_rolezeiro_month');

    const { order: maisOrder } = await buyAndPay(mais, published);
    const { order: rolezeiroOrder } = await buyAndPay(rolezeiro, published);
    await movePaymentBack(maisOrder.id, 10);
    await movePaymentBack(rolezeiroOrder.id, 10);
    await testApp.adminSql`
      update app.event_sessions
         set starts_at = now() + interval '30 hours', ends_at = now() + interval '36 hours'
       where id = ${published.sessionId}`;

    // Mais teve a taxa zerada pelo teto; recebe o ingresso com retenção.
    expect(await refundQuote(mais, maisOrder.id)).toMatchObject({
      eligible: true,
      basis: 'organizer_policy',
      totalCents: 9_000,
    });
    expect(await refundQuote(rolezeiro, rolezeiroOrder.id)).toMatchObject({
      eligible: false,
      ineligibleReason: 'refund_window_closed',
    });
  });
});
