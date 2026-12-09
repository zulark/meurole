import { randomUUID } from 'node:crypto';
import { PaymentReconciliationService } from '../src/modules/refunds/payment-reconciliation.service.js';
import { RefundAutomationService } from '../src/modules/refunds/refund-automation.service.js';
import { OrderExpirationService } from '../src/modules/sales/order-expiration.service.js';
import { createApi } from './support/fixtures.js';
import { createPurchaseHelpers } from './support/purchases.js';
import { createTestApp, type TestApp, type TestUser } from './support/test-app.js';

let testApp: TestApp;
let api: ReturnType<typeof createApi>;

beforeAll(async () => {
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

const {
  createBuyer,
  orderRequest,
  payWith,
  sendWebhook,
  providerPaymentIdOf,
  lotStock,
  organizer,
  buyAndPay,
} = createPurchaseHelpers(() => testApp);

const ORGANIZER_POLICY = {
  refundDeadlineHours: 72,
  refundRetentionBasisPoints: 1_000,
  refundFeeRefundable: false,
  refundAutoApprove: false,
};

function getOrder(buyer: TestUser, orderId: string) {
  return api.expectStatus(api.request(buyer, 'GET', `/v1/orders/${orderId}`), 200);
}

function requestRefund(buyer: TestUser, orderId: string, body: object = {}) {
  return api.request(buyer, 'POST', `/v1/orders/${orderId}/refunds`, body, {
    'idempotency-key': randomUUID(),
  });
}

async function ticketStatuses(orderId: string): Promise<string[]> {
  const rows =
    await testApp.adminSql`select status from app.tickets where order_id = ${orderId} order by id`;
  return rows.map((row) => row.status as string);
}

async function refundRow(refundId: string) {
  const [row] = await testApp.adminSql`select * from app.refunds where id = ${refundId}`;
  return row!;
}

async function movePaymentBack(orderId: string, days: number) {
  await testApp.adminSql`update app.orders set paid_at = now() - make_interval(days => ${days}) where id = ${orderId}`;
}

function lastProviderRefund() {
  return testApp.paymentProvider.refunds.at(-1)!;
}

describe('arrependimento legal', () => {
  it('reembolso integral automático: ingressos cancelados, estoque de volta e Stripe confirma', async () => {
    const { published } = await organizer({
      event: { serviceFeeBasisPoints: 1_000, serviceFeeFixedCents: 0 },
    });
    const buyer = await createBuyer();
    const { order } = await buyAndPay(buyer, published, [
      { ticketTypeId: published.ticketTypeId },
      { ticketTypeId: published.ticketTypeId },
    ]);
    expect(await lotStock(published.lotIds[0]!)).toEqual({ held: 0, sold: 2 });

    const quote = await api.expectStatus(
      api.request(buyer, 'GET', `/v1/orders/${order.id}/refund-quote`),
      200,
    );
    expect(quote).toMatchObject({
      eligible: true,
      basis: 'legal_withdrawal',
      autoApprove: true,
      totalCents: order.totalCents,
    });

    const refund = await api.expectStatus(
      requestRefund(buyer, order.id, { reason: 'Não vou poder ir' }),
      201,
    );
    expect(refund).toMatchObject({
      status: 'approved',
      origin: 'buyer',
      basis: 'legal_withdrawal',
      amountCents: order.totalCents,
    });
    expect(refund.items).toHaveLength(2);
    expect(await ticketStatuses(order.id)).toEqual(['canceled', 'canceled']);
    expect(await lotStock(published.lotIds[0]!)).toEqual({ held: 0, sold: 0 });

    await testApp.drainDomainEvents();
    const providerRefund = lastProviderRefund();
    expect(providerRefund).toMatchObject({
      amountCents: order.totalCents,
      idempotencyKey: `refund-${refund.id}-1`,
    });
    expect((await refundRow(refund.id)).status).toBe('processing');

    const webhook = await sendWebhook({
      kind: 'refund_succeeded',
      providerRefundId: providerRefund.providerRefundId,
    });
    expect(webhook.json().outcome).toBe('processed');
    expect((await getOrder(buyer, order.id)).status).toBe('refunded');

    const mine = await api.expectStatus(api.request(buyer, 'GET', '/v1/me/refunds'), 200);
    expect(mine[0]).toMatchObject({ id: refund.id, status: 'succeeded' });
    const stranger = await createBuyer('estranho');
    expect(await api.expectStatus(api.request(stranger, 'GET', '/v1/me/refunds'), 200)).toEqual([]);
    await api.expectStatus(
      api.request(stranger, 'GET', `/v1/orders/${order.id}/refund-quote`),
      404,
    );
  });

  it('reembolso parcial deixa o pedido partially_refunded e o ingresso não volta duas vezes', async () => {
    testApp.paymentProvider.nextRefundStatus = 'succeeded';
    const { published } = await organizer();
    const buyer = await createBuyer();
    const { order } = await buyAndPay(buyer, published, [
      { ticketTypeId: published.ticketTypeId },
      { ticketTypeId: published.ticketTypeId },
    ]);
    const [firstItemId] = order.items.map((item: { id: string }) => item.id);

    const attempts = await Promise.all(
      Array.from({ length: 5 }, () =>
        requestRefund(buyer, order.id, { orderItemIds: [firstItemId] }),
      ),
    );
    const statuses = attempts.map((attempt) => attempt.statusCode).sort();
    expect(statuses.filter((status) => status === 201)).toHaveLength(1);
    expect(statuses.every((status) => [201, 409, 422].includes(status))).toBe(true);

    await testApp.drainDomainEvents();
    expect((await getOrder(buyer, order.id)).status).toBe('partially_refunded');
    await api.expectStatus(requestRefund(buyer, order.id, { orderItemIds: [firstItemId] }), 422);
    expect(await lotStock(published.lotIds[0]!)).toEqual({ held: 0, sold: 1 });
  });

  it('fora dos 7 dias e sem política da empresa, não reembolsa', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();
    const { order } = await buyAndPay(buyer, published);
    await movePaymentBack(order.id, 8);

    const response = await api.expectStatus(requestRefund(buyer, order.id), 422);
    expect(response).toMatchObject({ code: 'refund_not_allowed' });
  });

  it('ingresso já usado não entra no reembolso', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();
    const { order } = await buyAndPay(buyer, published);
    await testApp.adminSql`update app.tickets set status = 'used', used_at = now() where order_id = ${order.id}`;

    const quote = await api.expectStatus(
      api.request(buyer, 'GET', `/v1/orders/${order.id}/refund-quote`),
      200,
    );
    expect(quote).toMatchObject({ eligible: false, ineligibleReason: 'nothing_to_refund' });
  });
});

describe('política da empresa', () => {
  it('com aprovação manual: rejeitar libera o ingresso, aprovar reembolsa com retenção', async () => {
    const { owner, published } = await organizer({ event: ORGANIZER_POLICY });
    const buyer = await createBuyer();
    const { order } = await buyAndPay(buyer, published);
    await movePaymentBack(order.id, 10);

    const quote = await api.expectStatus(
      api.request(buyer, 'GET', `/v1/orders/${order.id}/refund-quote`),
      200,
    );
    expect(quote).toMatchObject({ eligible: true, basis: 'organizer_policy', autoApprove: false });
    expect(quote.totalCents).toBe(Math.round(order.subtotalCents * 0.9));

    const requested = await api.expectStatus(requestRefund(buyer, order.id), 201);
    expect(requested.status).toBe('requested');
    expect(await ticketStatuses(order.id)).toEqual(['valid']);

    const base = `/v1/organizations/${published.organizationId}/refunds`;
    const pending = await api.expectStatus(
      api.request(owner, 'GET', `${base}?status=requested`),
      200,
    );
    expect(pending.map((refund: { id: string }) => refund.id)).toEqual([requested.id]);
    // Quem não é da empresa nem fica sabendo que ela existe.
    await api.expectStatus(api.request(buyer, 'POST', `${base}/${requested.id}/approve`), 404);

    const rejected = await api.expectStatus(
      api.request(owner, 'POST', `${base}/${requested.id}/reject`, { reason: 'Fora da política' }),
      201,
    );
    expect(rejected).toMatchObject({ status: 'rejected', rejectionReason: 'Fora da política' });
    await api.expectStatus(api.request(owner, 'POST', `${base}/${requested.id}/approve`), 409);

    const again = await api.expectStatus(requestRefund(buyer, order.id), 201);
    const approved = await api.expectStatus(
      api.request(owner, 'POST', `${base}/${again.id}/approve`),
      201,
    );
    expect(approved.status).toBe('approved');
    expect(await ticketStatuses(order.id)).toEqual(['canceled']);
    await testApp.drainDomainEvents();
    expect(lastProviderRefund().amountCents).toBe(quote.totalCents);

    const otherOwner = await testApp.createUser('outra-produtora');
    await api.expectStatus(api.request(otherOwner, 'GET', base), 404);
  });

  it('aprovação recusa ingresso usado enquanto o pedido esperava análise', async () => {
    const { owner, published } = await organizer({ event: ORGANIZER_POLICY });
    const buyer = await createBuyer();
    const { order } = await buyAndPay(buyer, published);
    await movePaymentBack(order.id, 10);
    const requested = await api.expectStatus(requestRefund(buyer, order.id), 201);
    await testApp.adminSql`update app.tickets set status = 'used' where order_id = ${order.id}`;

    const response = await api.expectStatus(
      api.request(
        owner,
        'POST',
        `/v1/organizations/${published.organizationId}/refunds/${requested.id}/approve`,
      ),
      422,
    );
    expect(response.code).toBe('ticket_already_used');
  });
});

describe('reembolsos automáticos', () => {
  it('pagamento atrasado sem estoque é devolvido sozinho', async () => {
    testApp.paymentProvider.nextRefundStatus = 'succeeded';
    const { published } = await organizer({
      lots: [{ name: 'Único', priceCents: 5_000, quantity: 1 }],
    });
    const lateBuyer = await createBuyer('atrasado');
    const order = await api.expectStatus(orderRequest(lateBuyer, published), 201);
    const payment = await payWith(lateBuyer, order.id, 'pix');
    await testApp.adminSql`update app.orders set expires_at = now() - interval '1 second' where id = ${order.id}`;
    await testApp.app.get(OrderExpirationService).expireDue();
    await buyAndPay(await createBuyer('rapido'), published);

    await sendWebhook({
      kind: 'payment_succeeded',
      providerPaymentId: await providerPaymentIdOf(payment.paymentId),
    });
    await testApp.drainDomainEvents();
    await testApp.drainDomainEvents();

    const refunds = await testApp.adminSql`select * from app.refunds where order_id = ${order.id}`;
    expect(refunds).toHaveLength(1);
    expect(refunds[0]).toMatchObject({ origin: 'late_payment', status: 'succeeded' });
    expect((await getOrder(lateBuyer, order.id)).status).toBe('refunded');
  });

  it('segundo pagamento do mesmo pedido é devolvido e o pedido continua válido', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();
    const order = await api.expectStatus(orderRequest(buyer, published), 201);
    const pixPayment = await payWith(buyer, order.id, 'pix');
    const pixProviderId = await providerPaymentIdOf(pixPayment.paymentId);
    const cardPayment = await payWith(buyer, order.id, 'card');
    const cardProviderId = await providerPaymentIdOf(cardPayment.paymentId);

    await sendWebhook({ kind: 'payment_succeeded', providerPaymentId: cardProviderId });
    await sendWebhook({ kind: 'payment_succeeded', providerPaymentId: pixProviderId });
    await testApp.drainDomainEvents();

    const refunds = await testApp.adminSql`select * from app.refunds where order_id = ${order.id}`;
    expect(refunds).toHaveLength(1);
    expect(refunds[0]).toMatchObject({
      origin: 'duplicate_payment',
      payment_id: pixPayment.paymentId,
    });
    expect(lastProviderRefund().providerPaymentId).toBe(pixProviderId);
    expect((await getOrder(buyer, order.id)).status).toBe('fulfilled');
  });

  it('evento cancelado: ingressos invalidados, reservas encerradas e todos reembolsados', async () => {
    const { owner, published } = await organizer({ event: ORGANIZER_POLICY });
    const firstBuyer = await createBuyer('primeiro');
    const secondBuyer = await createBuyer('segundo');
    const awaitingBuyer = await createBuyer('aguardando');
    const { order: firstOrder } = await buyAndPay(firstBuyer, published, [
      { ticketTypeId: published.ticketTypeId },
      { ticketTypeId: published.ticketTypeId },
    ]);
    const { order: secondOrder } = await buyAndPay(secondBuyer, published);
    await movePaymentBack(secondOrder.id, 10);
    const pendingRequest = await api.expectStatus(requestRefund(secondBuyer, secondOrder.id), 201);
    const awaitingOrder = await api.expectStatus(orderRequest(awaitingBuyer, published), 201);
    const awaitingPayment = await payWith(awaitingBuyer, awaitingOrder.id, 'pix');

    await api.expectStatus(
      api.request(
        owner,
        'POST',
        `/v1/organizations/${published.organizationId}/events/${published.eventId}/cancel`,
      ),
      201,
    );
    await testApp.drainDomainEvents();

    expect(await ticketStatuses(firstOrder.id)).toEqual(['canceled', 'canceled']);
    expect((await getOrder(awaitingBuyer, awaitingOrder.id)).status).toBe('canceled');
    expect((await refundRow(pendingRequest.id)).status).toBe('rejected');

    const refunds = await testApp.adminSql`
      select order_id, amount_cents::int as amount_cents, origin from app.refunds
      where order_id in (${firstOrder.id}, ${secondOrder.id}) and status <> 'rejected'`;
    expect(refunds).toHaveLength(2);
    for (const refund of refunds) {
      const order = refund.order_id === firstOrder.id ? firstOrder : secondOrder;
      expect(refund).toMatchObject({ origin: 'event_canceled', amount_cents: order.totalCents });
    }
    expect(
      (
        await testApp.adminSql`select 1 from app.refunds where status = 'processing' and order_id in (${firstOrder.id}, ${secondOrder.id})`
      ).length,
    ).toBe(2);

    // Pix pago depois do cancelamento: volta o dinheiro, não vira compra.
    await sendWebhook({
      kind: 'payment_succeeded',
      providerPaymentId: await providerPaymentIdOf(awaitingPayment.paymentId),
    });
    await testApp.drainDomainEvents();
    expect((await getOrder(awaitingBuyer, awaitingOrder.id)).status).toBe('late_paid');
    const [lateRefund] =
      await testApp.adminSql`select origin from app.refunds where order_id = ${awaitingOrder.id}`;
    expect(lateRefund?.origin).toBe('late_payment');

    // Reprocessar o evento não cria reembolso novo.
    await testApp.app.get(RefundAutomationService).refundCanceledEvent(published.eventId);
    const [countRow] = await testApp.adminSql`
      select count(*)::int as total from app.refunds
      where order_id in (${firstOrder.id}, ${secondOrder.id}) and status <> 'rejected'`;
    expect(countRow?.total).toBe(2);

    await api.expectStatus(requestRefund(firstBuyer, firstOrder.id), 422);
  });
});

describe('falhas e reconciliação', () => {
  it('provedor fora do ar: a reconciliação conclui o reembolso depois', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();
    const { order } = await buyAndPay(buyer, published);
    const refund = await api.expectStatus(requestRefund(buyer, order.id), 201);

    testApp.paymentProvider.failNextRefundCall = true;
    await expect(testApp.drainDomainEvents()).rejects.toThrow('provedor fora do ar');
    expect((await refundRow(refund.id)).status).toBe('processing');

    testApp.paymentProvider.nextRefundStatus = 'succeeded';
    await testApp.adminSql`update app.refunds set updated_at = now() - interval '5 minutes' where id = ${refund.id}`;
    await testApp.app.get(PaymentReconciliationService).reconcile();
    expect((await refundRow(refund.id)).status).toBe('succeeded');
    expect((await getOrder(buyer, order.id)).status).toBe('refunded');
  });

  it('reembolso recusado pelo provedor pode ser tentado de novo com outra chave', async () => {
    const { owner, published } = await organizer();
    const buyer = await createBuyer();
    const { order } = await buyAndPay(buyer, published);
    const refund = await api.expectStatus(requestRefund(buyer, order.id), 201);
    await testApp.drainDomainEvents();

    await sendWebhook({
      kind: 'refund_failed',
      providerRefundId: lastProviderRefund().providerRefundId,
      failureReason: 'charge_for_pending_refund_disputed',
    });
    expect(await refundRow(refund.id)).toMatchObject({
      status: 'failed',
      failure_reason: 'charge_for_pending_refund_disputed',
    });

    const base = `/v1/organizations/${published.organizationId}/refunds/${refund.id}`;
    await api.expectStatus(api.request(owner, 'POST', `${base}/retry`), 201);
    await api.expectStatus(api.request(owner, 'POST', `${base}/retry`), 409);
    await testApp.drainDomainEvents();
    expect(lastProviderRefund().idempotencyKey).toBe(`refund-${refund.id}-2`);
  });

  it('recusa definitiva do provedor vira falha visível, sem novas tentativas sozinhas', async () => {
    const { owner, published } = await organizer();
    const buyer = await createBuyer();
    const { order } = await buyAndPay(buyer, published);
    const refund = await api.expectStatus(requestRefund(buyer, order.id), 201);

    testApp.paymentProvider.refuseNextRefundWith = 'approval_required';
    await testApp.drainDomainEvents();
    expect(await refundRow(refund.id)).toMatchObject({
      status: 'failed',
      failure_reason: 'approval_required',
    });
    const failedRefunds = await api.expectStatus(
      api.request(
        owner,
        'GET',
        `/v1/organizations/${published.organizationId}/refunds?status=failed`,
      ),
      200,
    );
    expect(failedRefunds.map((item: { id: string }) => item.id)).toContain(refund.id);
  });

  it('webhook de pagamento perdido: a reconciliação confirma e o webhook tardio não gera reembolso', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();
    const order = await api.expectStatus(orderRequest(buyer, published), 201);
    const payment = await payWith(buyer, order.id, 'card');
    const providerPaymentId = await providerPaymentIdOf(payment.paymentId);
    await testApp.adminSql`update app.payments set created_at = now() - interval '20 minutes' where id = ${payment.paymentId}`;

    testApp.paymentProvider.paymentStatuses.set(providerPaymentId, 'succeeded');
    const result = await testApp.app.get(PaymentReconciliationService).reconcile();
    expect(result.paymentsChecked).toBeGreaterThanOrEqual(1);
    await testApp.drainDomainEvents();
    expect((await getOrder(buyer, order.id)).status).toBe('fulfilled');

    const lateWebhook = await sendWebhook({ kind: 'payment_succeeded', providerPaymentId });
    expect(lateWebhook.json().outcome).toBe('ignored');
    await testApp.drainDomainEvents();
    expect(
      await testApp.adminSql`select 1 from app.refunds where order_id = ${order.id}`,
    ).toHaveLength(0);
  });
});
