import { setTimeout as sleep } from 'node:timers/promises';
import { createApi } from './support/fixtures.js';
import { createPurchaseHelpers } from './support/purchases.js';
import { createTestApp, type TestApp } from './support/test-app.js';

// API sem REDIS_URL: rotinas no agendador do processo HTTP, eventos entregues no próprio processo,
// fila virtual em memória e portão de estoque desligado.
let testApp: TestApp;
let api: ReturnType<typeof createApi>;

beforeAll(async () => {
  testApp = await createTestApp({ redis: false });
  api = createApi(testApp);
});

afterAll(async () => {
  await testApp?.close();
});

const {
  createBuyer,
  orderRequest,
  payWith,
  sendWebhook,
  providerPaymentIdOf,
  lotStock,
  organizer,
} = createPurchaseHelpers(() => testApp);

async function eventually<Value>(
  read: () => Promise<Value>,
  isDone: (value: Value) => boolean,
  timeoutMs = 15_000,
): Promise<Value> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (isDone(value) || Date.now() > deadline) return value;
    await sleep(100);
  }
}

describe('sem Redis', () => {
  it('readiness reporta o Redis como desligado', async () => {
    const response = await testApp.app.inject({ method: 'GET', url: '/health/ready' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      status: 'up',
      checks: { database: 'up', redis: 'disabled' },
    });
  });

  it('compra paga: o OrderPaid é entregue no processo e emite os ingressos', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();

    const order = await api.expectStatus(orderRequest(buyer, published), 201);
    const payment = await payWith(buyer, order.id, 'card');
    const providerPaymentId = await providerPaymentIdOf(payment.paymentId);
    const webhook = await sendWebhook({ kind: 'payment_succeeded', providerPaymentId });
    expect(webhook.json().outcome).toBe('processed');

    const handled = await testApp.drainDomainEvents();
    expect(handled).toEqual(expect.arrayContaining(['OrderPaid', 'TicketsIssued']));
    const paidOrder = await api.expectStatus(
      api.request(buyer, 'GET', `/v1/orders/${order.id}`),
      200,
    );
    expect(paidOrder.status).toBe('fulfilled');
    const tickets = await api.expectStatus(api.request(buyer, 'GET', '/v1/me/tickets'), 200);
    expect(tickets).toHaveLength(1);
    expect(await lotStock(published.lotIds[0]!)).toEqual({ held: 0, sold: 1 });
  });

  it('reserva vencida expira pelo agendador e o OrderExpired cancela o Pix aberto', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();
    const order = await api.expectStatus(orderRequest(buyer, published), 201);
    const payment = await payWith(buyer, order.id, 'pix');
    const providerPaymentId = await providerPaymentIdOf(payment.paymentId);

    await testApp.adminSql`update app.orders set expires_at = now() - interval '1 second' where id = ${order.id}`;
    const expired = await eventually(
      () => api.expectStatus(api.request(buyer, 'GET', `/v1/orders/${order.id}`), 200),
      (current) => current.status === 'expired',
    );
    expect(expired.status).toBe('expired');
    expect(await lotStock(published.lotIds[0]!)).toEqual({ held: 0, sold: 0 });

    const handled = await testApp.drainDomainEvents();
    expect(handled).toContain('OrderExpired');
    expect(testApp.paymentProvider.canceled).toContain(providerPaymentId);
  });

  it('fila virtual em memória admite pelo agendador e o token libera o checkout', async () => {
    const { published } = await organizer({
      session: { queueMode: 'always', queueAdmitPerMinute: 60 },
    });
    const buyer = await createBuyer('fila-sem-redis');
    const queueUrl = `/v1/sessions/${published.sessionId}/queue`;

    const joined = await api.expectStatus(api.request(buyer, 'POST', queueUrl), 201);
    expect(['waiting', 'admitted']).toContain(joined.state);

    const status = await eventually(
      () => api.expectStatus(api.request(buyer, 'GET', queueUrl), 200),
      (current) => current.state === 'admitted',
    );
    expect(status.state).toBe('admitted');

    await api.expectStatus(
      orderRequest(buyer, published, undefined, {
        headers: { 'x-admission-token': status.admissionToken },
      }),
      201,
    );
  });
});
