import { randomUUID } from 'node:crypto';
import { generateCpf } from './cpf.js';
import { FAKE_WEBHOOK_SIGNATURE, type FakeWebhookBody } from './fake-payment-provider.js';
import {
  createApi,
  createCatalogFixtures,
  type PublishedEvent,
  type PublishedEventOptions,
} from './fixtures.js';
import type { TestApp, TestUser } from './test-app.js';

export interface TicketRequest {
  ticketTypeId: string;
  priceVariant?: 'full' | 'half';
  holder?: { name: string; cpf: string };
}

// Recebe o app por função porque as suítes só o criam no beforeAll.
export function createPurchaseHelpers(currentApp: () => TestApp) {
  const api = () => createApi(currentApp());

  async function createBuyer(
    prefix = 'comprador',
    cpf = generateCpf(),
  ): Promise<TestUser & { cpf: string }> {
    const buyer = await currentApp().createUser(prefix);
    await api().expectStatus(
      api().request(buyer, 'PUT', '/v1/me/profile', { fullName: 'Pessoa Compradora', cpf }),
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
    return api().request(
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
    return api().expectStatus(
      api().request(
        buyer,
        'POST',
        `/v1/orders/${orderId}/payments`,
        { method },
        { 'idempotency-key': randomUUID() },
      ),
      201,
    );
  }

  function sendWebhook(
    body: Omit<FakeWebhookBody, 'id'> & { id?: string },
    signature = FAKE_WEBHOOK_SIGNATURE,
  ) {
    return currentApp().app.inject({
      method: 'POST',
      url: '/v1/webhooks/stripe',
      headers: { 'content-type': 'application/json', 'stripe-signature': signature },
      payload: JSON.stringify({ id: `evt_${randomUUID()}`, ...body }),
    });
  }

  async function providerPaymentIdOf(paymentId: string): Promise<string> {
    const [payment] = await currentApp()
      .adminSql`select provider_payment_id from app.payments where id = ${paymentId}`;
    return payment!.provider_payment_id;
  }

  async function lotStock(lotId: string) {
    const [lot] = await currentApp().adminSql`select held, sold from app.lots where id = ${lotId}`;
    return { held: lot!.held as number, sold: lot!.sold as number };
  }

  async function organizer(options: PublishedEventOptions = {}) {
    const owner = await currentApp().createUser('produtora');
    const published = await createCatalogFixtures(currentApp()).createPublishedEvent(
      owner,
      options,
    );
    return { owner, published };
  }

  // Compra completa: pedido, pagamento, webhook e emissão dos ingressos.
  async function buyAndPay(
    buyer: TestUser,
    published: PublishedEvent,
    tickets?: TicketRequest[],
    method: 'pix' | 'card' = 'card',
  ) {
    const order = await api().expectStatus(orderRequest(buyer, published, tickets), 201);
    const payment = await payWith(buyer, order.id, method);
    const providerPaymentId = await providerPaymentIdOf(payment.paymentId);
    await sendWebhook({ kind: 'payment_succeeded', providerPaymentId });
    await currentApp().drainDomainEvents();
    return { order, payment, providerPaymentId };
  }

  return {
    createBuyer,
    orderRequest,
    payWith,
    sendWebhook,
    providerPaymentIdOf,
    lotStock,
    organizer,
    buyAndPay,
  };
}
