import { randomUUID } from 'node:crypto';
import { OrderExpirationService } from '../src/modules/sales/order-expiration.service.js';
import { WaitingRoomService } from '../src/modules/waiting-room/waiting-room.service.js';
import { generateCpf } from './support/cpf.js';
import { FAKE_WEBHOOK_SIGNATURE, type FakeWebhookBody } from './support/fake-payment-provider.js';
import {
  createApi,
  createCatalogFixtures,
  daysFromNow,
  type PublishedEvent,
  type PublishedEventOptions,
} from './support/fixtures.js';
import { createTestApp, type TestApp, type TestUser } from './support/test-app.js';

let testApp: TestApp;
let api: ReturnType<typeof createApi>;
let fixtures: ReturnType<typeof createCatalogFixtures>;

beforeAll(async () => {
  testApp = await createTestApp();
  api = createApi(testApp);
  fixtures = createCatalogFixtures(testApp);
});

afterAll(async () => {
  await testApp?.close();
});

interface TicketRequest {
  ticketTypeId: string;
  priceVariant?: 'full' | 'half';
  holder?: { name: string; cpf: string };
}

async function createBuyer(
  prefix = 'comprador',
  cpf = generateCpf(),
): Promise<TestUser & { cpf: string }> {
  const buyer = await testApp.createUser(prefix);
  await api.expectStatus(
    api.request(buyer, 'PUT', '/v1/me/profile', { fullName: 'Pessoa Compradora', cpf }),
    200,
  );
  return { ...buyer, cpf };
}

function orderRequest(
  buyer: TestUser,
  published: PublishedEvent,
  tickets: TicketRequest[] = [{ ticketTypeId: published.ticketTypeId }],
  options: { idempotencyKey?: string; headers?: Record<string, string>; extra?: object } = {},
) {
  return api.request(
    buyer,
    'POST',
    '/v1/orders',
    {
      sessionId: published.sessionId,
      salesWindowId: published.salesWindowId,
      tickets,
      ...options.extra,
    },
    { 'idempotency-key': options.idempotencyKey ?? randomUUID(), ...options.headers },
  );
}

function payWith(buyer: TestUser, orderId: string, method: 'pix' | 'card' = 'pix') {
  return api.expectStatus(
    api.request(
      buyer,
      'POST',
      `/v1/orders/${orderId}/payments`,
      { method },
      {
        'idempotency-key': randomUUID(),
      },
    ),
    201,
  );
}

function sendWebhook(
  body: Omit<FakeWebhookBody, 'id'> & { id?: string },
  signature = FAKE_WEBHOOK_SIGNATURE,
) {
  return testApp.app.inject({
    method: 'POST',
    url: '/v1/webhooks/stripe',
    headers: { 'content-type': 'application/json', 'stripe-signature': signature },
    payload: JSON.stringify({ id: `evt_${randomUUID()}`, ...body }),
  });
}

async function providerPaymentIdOf(paymentId: string): Promise<string> {
  const [payment] =
    await testApp.adminSql`select provider_payment_id from app.payments where id = ${paymentId}`;
  return payment!.provider_payment_id;
}

async function lotStock(lotId: string) {
  const [lot] = await testApp.adminSql`select held, sold from app.lots where id = ${lotId}`;
  return { held: lot!.held as number, sold: lot!.sold as number };
}

async function organizer(options: PublishedEventOptions = {}) {
  const owner = await testApp.createUser('produtora');
  const published = await fixtures.createPublishedEvent(owner, options);
  return { owner, published };
}

describe('compra ponta a ponta', () => {
  it('pedido → Pix → webhook → ingressos com QR rotativo', async () => {
    const { published } = await organizer({
      event: { serviceFeeBasisPoints: 1_000, serviceFeeFixedCents: 200 },
    });
    const buyer = await createBuyer();

    const order = await api.expectStatus(
      orderRequest(buyer, published, [
        { ticketTypeId: published.ticketTypeId },
        { ticketTypeId: published.ticketTypeId, priceVariant: 'half' },
      ]),
      201,
    );
    expect(order).toMatchObject({
      status: 'awaiting_payment',
      subtotalCents: 15_000,
      feesCents: 1_200 + 700,
      totalCents: 16_900,
      payment: null,
    });
    expect(order.items.map((item: { lotName: string }) => item.lotName)).toEqual([
      '1º lote',
      '1º lote',
    ]);
    expect(await lotStock(published.lotIds[0]!)).toEqual({ held: 2, sold: 0 });

    const payment = await payWith(buyer, order.id, 'pix');
    expect(payment).toMatchObject({
      method: 'pix',
      status: 'requires_action',
      amountCents: 16_900,
    });
    expect(payment.pix.qrCode).toContain('pix');
    const providerRequest = testApp.paymentProvider.created.at(-1)!;
    expect(providerRequest.pixExpiresAfterSeconds).toBeLessThan(600);
    expect(providerRequest.metadata.order_id).toBe(order.id);

    const providerPaymentId = await providerPaymentIdOf(payment.paymentId);
    const webhook = await sendWebhook({ kind: 'payment_succeeded', providerPaymentId });
    expect(webhook.statusCode).toBe(200);
    expect(webhook.json().outcome).toBe('processed');
    expect(await lotStock(published.lotIds[0]!)).toEqual({ held: 0, sold: 2 });

    const handled = await testApp.drainDomainEvents();
    expect(handled).toContain('OrderPaid');

    const paidOrder = await api.expectStatus(
      api.request(buyer, 'GET', `/v1/orders/${order.id}`),
      200,
    );
    expect(paidOrder.status).toBe('fulfilled');
    expect(paidOrder.payment).toMatchObject({ status: 'succeeded' });

    const tickets = await api.expectStatus(api.request(buyer, 'GET', '/v1/me/tickets'), 200);
    expect(tickets).toHaveLength(2);
    expect(tickets.map((ticket: { priceVariant: string }) => ticket.priceVariant).sort()).toEqual([
      'full',
      'half',
    ]);

    const code = await api.expectStatus(
      api.request(buyer, 'GET', `/v1/me/tickets/${tickets[0].id}/code`),
      200,
    );
    expect(code.code).toMatch(new RegExp(`^MR1\\.${tickets[0].id}\\.\\d+\\.[\\w-]{22}$`));

    const stranger = await createBuyer('estranho');
    await api.expectStatus(api.request(stranger, 'GET', `/v1/orders/${order.id}`), 404);
    await api.expectStatus(api.request(stranger, 'GET', `/v1/me/tickets/${tickets[0].id}`), 404);
  });

  it('webhook repetido não vende duas vezes e emissão é idempotente', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();
    const order = await api.expectStatus(orderRequest(buyer, published), 201);
    const payment = await payWith(buyer, order.id, 'card');
    expect(payment.clientSecret).toBeTruthy();
    const providerPaymentId = await providerPaymentIdOf(payment.paymentId);

    const eventId = `evt_${randomUUID()}`;
    expect(
      (await sendWebhook({ id: eventId, kind: 'payment_succeeded', providerPaymentId })).json()
        .outcome,
    ).toBe('processed');
    expect(
      (await sendWebhook({ id: eventId, kind: 'payment_succeeded', providerPaymentId })).json()
        .outcome,
    ).toBe('duplicate');
    // Mesmo pagamento com outro id de evento: a transição condicional não repete a venda.
    await sendWebhook({ kind: 'payment_succeeded', providerPaymentId });
    expect(await lotStock(published.lotIds[0]!)).toEqual({ held: 0, sold: 1 });

    await testApp.drainDomainEvents();
    await testApp.drainDomainEvents();
    const tickets = await api.expectStatus(api.request(buyer, 'GET', '/v1/me/tickets'), 200);
    expect(tickets).toHaveLength(1);
  });

  it('webhook com assinatura inválida é recusado', async () => {
    const response = await sendWebhook(
      { kind: 'payment_succeeded', providerPaymentId: 'pi_x' },
      'errada',
    );
    expect(response.statusCode).toBe(400);
    expect(response.json().code).toBe('invalid_signature');
  });

  it('cartão recusado mantém o pedido aberto para nova tentativa', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();
    const order = await api.expectStatus(orderRequest(buyer, published), 201);
    const firstPayment = await payWith(buyer, order.id, 'card');
    await sendWebhook({
      kind: 'payment_failed',
      providerPaymentId: await providerPaymentIdOf(firstPayment.paymentId),
      failureReason: 'Cartão recusado',
    });
    const afterFailure = await api.expectStatus(
      api.request(buyer, 'GET', `/v1/orders/${order.id}`),
      200,
    );
    expect(afterFailure).toMatchObject({
      status: 'awaiting_payment',
      payment: { status: 'failed' },
    });

    const pixPayment = await payWith(buyer, order.id, 'pix');
    expect(pixPayment.status).toBe('requires_action');
  });

  it('trocar de método cancela a tentativa anterior', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();
    const order = await api.expectStatus(orderRequest(buyer, published), 201);
    const cardPayment = await payWith(buyer, order.id, 'card');
    await payWith(buyer, order.id, 'pix');
    expect(testApp.paymentProvider.canceled).toContain(
      await providerPaymentIdOf(cardPayment.paymentId),
    );
  });
});

describe('idempotência', () => {
  it('mesma chave devolve o mesmo pedido; chave reaproveitada com outro corpo é recusada', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();
    const idempotencyKey = randomUUID();

    const first = await orderRequest(buyer, published, undefined, { idempotencyKey });
    const replay = await orderRequest(buyer, published, undefined, { idempotencyKey });
    expect(first.statusCode).toBe(201);
    expect(replay.statusCode).toBe(201);
    expect(replay.json().id).toBe(first.json().id);
    expect(replay.headers['idempotent-replayed']).toBe('true');
    expect(await lotStock(published.lotIds[0]!)).toEqual({ held: 1, sold: 0 });

    const reused = await orderRequest(
      buyer,
      published,
      [{ ticketTypeId: published.ticketTypeId }, { ticketTypeId: published.ticketTypeId }],
      { idempotencyKey },
    );
    expect(reused.statusCode).toBe(422);
    expect(reused.json().code).toBe('idempotency_key_reused');
  });

  it('exige o header Idempotency-Key', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();
    const response = await api.request(buyer, 'POST', '/v1/orders', {
      sessionId: published.sessionId,
      salesWindowId: published.salesWindowId,
      tickets: [{ ticketTypeId: published.ticketTypeId }],
    });
    expect(response.statusCode).toBe(400);
  });

  it('erro de regra também é repetido igual', async () => {
    const { published } = await organizer({
      lots: [{ name: 'Único', priceCents: 5_000, quantity: 1 }],
    });
    const firstBuyer = await createBuyer();
    const secondBuyer = await createBuyer();
    await api.expectStatus(orderRequest(firstBuyer, published), 201);

    const idempotencyKey = randomUUID();
    const soldOut = await orderRequest(secondBuyer, published, undefined, { idempotencyKey });
    expect(soldOut.statusCode).toBe(409);
    const replay = await orderRequest(secondBuyer, published, undefined, { idempotencyKey });
    expect(replay.statusCode).toBe(409);
    expect(replay.json().code).toBe('sold_out');
    expect(replay.headers['idempotent-replayed']).toBe('true');
  });
});

describe('estoque e concorrência', () => {
  it('30 compras simultâneas por 5 ingressos: exatamente 5 vendidos, zero overselling', async () => {
    const { published } = await organizer({
      lots: [{ name: 'Lote único', priceCents: 8_000, quantity: 5 }],
    });
    const buyers = await Promise.all(Array.from({ length: 30 }, () => createBuyer('corrida')));

    const responses = await Promise.all(buyers.map((buyer) => orderRequest(buyer, published)));
    const statusCounts = responses.reduce<Record<number, number>>((counts, response) => {
      counts[response.statusCode] = (counts[response.statusCode] ?? 0) + 1;
      return counts;
    }, {});
    expect(statusCounts).toEqual({ 201: 5, 409: 25 });
    expect(await lotStock(published.lotIds[0]!)).toEqual({ held: 5, sold: 0 });
  });

  it('vira para o próximo lote quando o atual não tem a quantidade pedida', async () => {
    const { published } = await organizer({
      lots: [
        { name: '1º lote', priceCents: 10_000, quantity: 2 },
        { name: '2º lote', priceCents: 12_000, quantity: 10 },
      ],
      ticketType: { maxPerOrder: 10 },
    });
    const buyer = await createBuyer();
    const order = await api.expectStatus(
      orderRequest(
        buyer,
        published,
        Array.from({ length: 3 }, () => ({ ticketTypeId: published.ticketTypeId })),
      ),
      201,
    );
    expect(order.items.every((item: { lotName: string }) => item.lotName === '2º lote')).toBe(true);
    expect(order.subtotalCents).toBe(36_000);
  });

  it('cancelar devolve o estoque e cancela o pagamento aberto', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();
    const order = await api.expectStatus(orderRequest(buyer, published), 201);
    const payment = await payWith(buyer, order.id, 'pix');

    const canceled = await api.expectStatus(
      api.request(buyer, 'POST', `/v1/orders/${order.id}/cancel`),
      201,
    );
    expect(canceled.status).toBe('canceled');
    expect(await lotStock(published.lotIds[0]!)).toEqual({ held: 0, sold: 0 });

    await testApp.drainDomainEvents();
    expect(testApp.paymentProvider.canceled).toContain(
      await providerPaymentIdOf(payment.paymentId),
    );
  });
});

describe('expiração e pagamento atrasado', () => {
  async function expireOrder(orderId: string) {
    await testApp.adminSql`update app.orders set expires_at = now() - interval '1 second' where id = ${orderId}`;
    await testApp.app.get(OrderExpirationService).expireDue();
  }

  it('reserva vencida volta para o estoque', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();
    const order = await api.expectStatus(orderRequest(buyer, published), 201);
    await expireOrder(order.id);

    const expired = await api.expectStatus(
      api.request(buyer, 'GET', `/v1/orders/${order.id}`),
      200,
    );
    expect(expired.status).toBe('expired');
    expect(await lotStock(published.lotIds[0]!)).toEqual({ held: 0, sold: 0 });
    await api.expectStatus(
      api.request(
        buyer,
        'POST',
        `/v1/orders/${order.id}/payments`,
        { method: 'pix' },
        { 'idempotency-key': randomUUID() },
      ),
      422,
    );
  });

  it('pagamento que chega depois da expiração é honrado se ainda há estoque', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();
    const order = await api.expectStatus(orderRequest(buyer, published), 201);
    const payment = await payWith(buyer, order.id, 'pix');
    await expireOrder(order.id);

    await sendWebhook({
      kind: 'payment_succeeded',
      providerPaymentId: await providerPaymentIdOf(payment.paymentId),
    });
    await testApp.drainDomainEvents();
    const honored = await api.expectStatus(
      api.request(buyer, 'GET', `/v1/orders/${order.id}`),
      200,
    );
    expect(honored.status).toBe('fulfilled');
    expect(await lotStock(published.lotIds[0]!)).toEqual({ held: 0, sold: 1 });
  });

  it('pagamento atrasado sem estoque vira late_paid e pede reembolso', async () => {
    const { published } = await organizer({
      lots: [{ name: 'Único', priceCents: 5_000, quantity: 1 }],
    });
    const lateBuyer = await createBuyer('atrasado');
    const order = await api.expectStatus(orderRequest(lateBuyer, published), 201);
    const payment = await payWith(lateBuyer, order.id, 'pix');
    await expireOrder(order.id);

    const fastBuyer = await createBuyer('rapido');
    const otherOrder = await api.expectStatus(orderRequest(fastBuyer, published), 201);
    const otherPayment = await payWith(fastBuyer, otherOrder.id, 'card');
    await sendWebhook({
      kind: 'payment_succeeded',
      providerPaymentId: await providerPaymentIdOf(otherPayment.paymentId),
    });

    await sendWebhook({
      kind: 'payment_succeeded',
      providerPaymentId: await providerPaymentIdOf(payment.paymentId),
    });
    const late = await api.expectStatus(
      api.request(lateBuyer, 'GET', `/v1/orders/${order.id}`),
      200,
    );
    expect(late.status).toBe('late_paid');
    expect(await lotStock(published.lotIds[0]!)).toEqual({ held: 0, sold: 1 });
    expect(await testApp.drainDomainEvents()).toContain('OrderNeedsRefund');
  });
});

describe('regras de compra', () => {
  it('exige perfil completo', async () => {
    const { published } = await organizer();
    const buyerWithoutProfile = await testApp.createUser('sem-perfil');
    const response = await orderRequest(buyerWithoutProfile, published);
    expect(response.statusCode).toBe(422);
    expect(response.json().code).toBe('profile_incomplete');
  });

  it('limite por CPF vale entre pedidos', async () => {
    const { published } = await organizer({
      event: { maxTicketsPerCpf: 2 },
      ticketType: { maxPerOrder: 6 },
    });
    const buyer = await createBuyer();
    const twoTickets = [
      { ticketTypeId: published.ticketTypeId },
      { ticketTypeId: published.ticketTypeId },
    ];
    await api.expectStatus(orderRequest(buyer, published, twoTickets), 201);
    const overLimit = await orderRequest(buyer, published);
    expect(overLimit.statusCode).toBe(409);
    expect(overLimit.json().code).toBe('cpf_limit_exceeded');
  });

  it('cota de meia-entrada da sessão', async () => {
    const { published } = await organizer({ session: { halfPriceQuota: 1 } });
    const buyer = await createBuyer();
    const twoHalf = [
      { ticketTypeId: published.ticketTypeId, priceVariant: 'half' as const },
      { ticketTypeId: published.ticketTypeId, priceVariant: 'half' as const },
    ];
    const response = await orderRequest(buyer, published, twoHalf);
    expect(response.statusCode).toBe(409);
    expect(response.json().code).toBe('half_price_sold_out');
    await api.expectStatus(orderRequest(buyer, published, [twoHalf[0]!]), 201);
  });

  it('evento nominal exige titular em cada ingresso', async () => {
    const { published } = await organizer({ event: { requiresNominalTickets: true } });
    const buyer = await createBuyer();
    const withoutHolder = await orderRequest(buyer, published);
    expect(withoutHolder.json().code).toBe('holder_required');

    const order = await api.expectStatus(
      orderRequest(buyer, published, [
        {
          ticketTypeId: published.ticketTypeId,
          holder: { name: 'Ana Titular', cpf: generateCpf() },
        },
      ]),
      201,
    );
    expect(order.items[0].holderName).toBe('Ana Titular');
  });

  it('janela de venda fechada recusa o pedido', async () => {
    const { published } = await organizer({
      salesWindow: { startsAt: daysFromNow(2), endsAt: daysFromNow(3) },
    });
    const buyer = await createBuyer();
    const response = await orderRequest(buyer, published);
    expect(response.json().code).toBe('sales_window_closed');
  });
});

describe('pré-venda', () => {
  it('código de acesso com limite de usos, devolvido quando o pedido expira', async () => {
    const { owner, published } = await organizer({
      salesWindow: { kind: 'code', name: 'Fã-clube' },
    });
    await api.expectStatus(
      api.request(
        owner,
        'POST',
        `/v1/organizations/${published.organizationId}/sales-windows/${published.salesWindowId}/access-codes`,
        {
          codes: [{ code: 'FANCLUB', maxUses: 1 }],
        },
      ),
      201,
    );
    const firstBuyer = await createBuyer();
    const secondBuyer = await createBuyer();

    expect((await orderRequest(firstBuyer, published)).json().code).toBe('access_code_required');
    const order = await api.expectStatus(
      orderRequest(firstBuyer, published, undefined, { extra: { accessCode: 'fanclub' } }),
      201,
    );
    const exhausted = await orderRequest(secondBuyer, published, undefined, {
      extra: { accessCode: 'FANCLUB' },
    });
    expect(exhausted.json().code).toBe('invalid_access_code');

    await testApp.adminSql`update app.orders set expires_at = now() - interval '1 second' where id = ${order.id}`;
    await testApp.app.get(OrderExpirationService).expireDue();
    await api.expectStatus(
      orderRequest(secondBuyer, published, undefined, { extra: { accessCode: 'FANCLUB' } }),
      201,
    );
  });

  it('lista por e-mail ou CPF', async () => {
    const { owner, published } = await organizer({
      salesWindow: { kind: 'list', name: 'Lista VIP' },
    });
    const listedByEmail = await createBuyer('vip');
    const listedByCpf = await createBuyer('vip-cpf');
    const outsider = await createBuyer('fora');
    await api.expectStatus(
      api.request(
        owner,
        'POST',
        `/v1/organizations/${published.organizationId}/sales-windows/${published.salesWindowId}/access-list`,
        {
          entries: [{ email: listedByEmail.email }, { cpf: listedByCpf.cpf }],
        },
      ),
      201,
    );

    await api.expectStatus(orderRequest(listedByEmail, published), 201);
    await api.expectStatus(orderRequest(listedByCpf, published), 201);
    const refused = await orderRequest(outsider, published);
    expect(refused.statusCode).toBe(403);
    expect(refused.json().code).toBe('not_on_access_list');
  });
});

describe('fila virtual', () => {
  it('sessão com fila exige o token de admissão', async () => {
    const { published } = await organizer({
      session: { queueMode: 'always', queueAdmitPerMinute: 60 },
    });
    const firstBuyer = await createBuyer('fila-1');
    const secondBuyer = await createBuyer('fila-2');

    const withoutToken = await orderRequest(firstBuyer, published);
    expect(withoutToken.statusCode).toBe(403);
    expect(withoutToken.json().code).toBe('admission_required');

    const queueUrl = `/v1/sessions/${published.sessionId}/queue`;
    const firstJoin = await api.expectStatus(api.request(firstBuyer, 'POST', queueUrl), 201);
    const secondJoin = await api.expectStatus(api.request(secondBuyer, 'POST', queueUrl), 201);
    expect(firstJoin).toMatchObject({ state: 'waiting', position: 1 });
    expect(secondJoin).toMatchObject({ state: 'waiting', position: 2 });
    const joinAgain = await api.expectStatus(api.request(firstBuyer, 'POST', queueUrl), 201);
    expect(joinAgain.position).toBe(1);

    // 60/min → 1 por rodada: só o primeiro entra.
    await testApp.app.get(WaitingRoomService).admitNextBatches();
    const firstStatus = await api.expectStatus(api.request(firstBuyer, 'GET', queueUrl), 200);
    const secondStatus = await api.expectStatus(api.request(secondBuyer, 'GET', queueUrl), 200);
    expect(firstStatus.state).toBe('admitted');
    expect(secondStatus).toMatchObject({ state: 'waiting', position: 1 });

    const stolenToken = await orderRequest(secondBuyer, published, undefined, {
      headers: { 'x-admission-token': firstStatus.admissionToken },
    });
    expect(stolenToken.statusCode).toBe(403);

    await api.expectStatus(
      orderRequest(firstBuyer, published, undefined, {
        headers: { 'x-admission-token': firstStatus.admissionToken },
      }),
      201,
    );
  });

  it('sessão sem fila responde not_required', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();
    const status = await api.expectStatus(
      api.request(buyer, 'POST', `/v1/sessions/${published.sessionId}/queue`),
      201,
    );
    expect(status.state).toBe('not_required');
  });
});
