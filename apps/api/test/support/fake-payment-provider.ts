import { randomUUID } from 'node:crypto';
import { DomainError } from '../../src/platform/errors/domain-error.js';
import type { PaymentStatus } from '@meurole/contracts';
import type {
  CreatePaymentRequest,
  CreateRefundRequest,
  ProviderRefund,
  PaymentProvider,
  ProviderPayment,
  ProviderPaymentEvent,
} from '../../src/modules/payments/payment-provider.js';
import { ProviderRefundRefused } from '../../src/modules/payments/payment-provider.js';

export const FAKE_WEBHOOK_SIGNATURE = 'fake-signature';

export interface FakeWebhookBody {
  id: string;
  kind: ProviderPaymentEvent['kind'];
  providerPaymentId?: string;
  providerRefundId?: string;
  failureReason?: string;
}

// Provedor em memória: registra o que a API pediu e aceita webhooks com uma assinatura fixa.
export class FakePaymentProvider implements PaymentProvider {
  readonly name = 'stripe';
  readonly created: CreatePaymentRequest[] = [];
  readonly canceled: string[] = [];
  readonly refunds: (CreateRefundRequest & ProviderRefund)[] = [];
  // A reconciliação consulta estes estados, como se fossem a verdade do provedor.
  readonly paymentStatuses = new Map<string, PaymentStatus>();
  readonly refundStatuses = new Map<string, ProviderRefund['status']>();
  nextRefundStatus: ProviderRefund['status'] = 'pending';
  failNextRefundCall = false;
  refuseNextRefundWith: string | null = null;
  private readonly paymentsByIdempotencyKey = new Map<string, ProviderPayment>();

  async createPayment(request: CreatePaymentRequest): Promise<ProviderPayment> {
    const existing = this.paymentsByIdempotencyKey.get(request.idempotencyKey);
    if (existing) return existing;
    this.created.push(request);
    const providerPaymentId = `pi_fake_${randomUUID()}`;
    const payment: ProviderPayment =
      request.method === 'pix'
        ? {
            providerPaymentId,
            status: 'requires_action',
            clientSecret: null,
            pix: {
              qrCode: `00020126pix${providerPaymentId}`,
              qrImageUrl: null,
              expiresAt: new Date(Date.now() + request.pixExpiresAfterSeconds * 1000).toISOString(),
            },
          }
        : {
            providerPaymentId,
            status: 'pending',
            clientSecret: `${providerPaymentId}_secret`,
            pix: null,
          };
    this.paymentsByIdempotencyKey.set(request.idempotencyKey, payment);
    return payment;
  }

  async cancelPayment(providerPaymentId: string): Promise<void> {
    this.canceled.push(providerPaymentId);
  }

  async getPaymentStatus(providerPaymentId: string): Promise<PaymentStatus> {
    return this.paymentStatuses.get(providerPaymentId) ?? 'pending';
  }

  async refund(request: CreateRefundRequest): Promise<ProviderRefund> {
    if (this.refuseNextRefundWith) {
      const reason = this.refuseNextRefundWith;
      this.refuseNextRefundWith = null;
      throw new ProviderRefundRefused(reason);
    }
    if (this.failNextRefundCall) {
      this.failNextRefundCall = false;
      throw new Error('provedor fora do ar');
    }
    const existing = this.refunds.find(
      (refund) => refund.idempotencyKey === request.idempotencyKey,
    );
    if (existing) return existing;
    const refund = {
      ...request,
      providerRefundId: `re_fake_${randomUUID()}`,
      status: this.nextRefundStatus,
      failureReason: null,
    };
    this.refunds.push(refund);
    this.refundStatuses.set(refund.providerRefundId, refund.status);
    return refund;
  }

  async getRefund(providerRefundId: string): Promise<ProviderRefund> {
    return {
      providerRefundId,
      status: this.refundStatuses.get(providerRefundId) ?? 'pending',
      failureReason: null,
    };
  }

  parseWebhook(rawBody: Buffer, signature: string | undefined): ProviderPaymentEvent {
    if (signature !== FAKE_WEBHOOK_SIGNATURE) {
      throw new DomainError('invalid_signature', 'Assinatura do webhook inválida.', 400);
    }
    const body = JSON.parse(rawBody.toString('utf8')) as FakeWebhookBody;
    return {
      eventId: body.id,
      kind: body.kind,
      providerType: `fake.${body.kind}`,
      providerPaymentId: body.providerPaymentId ?? null,
      providerRefundId: body.providerRefundId ?? null,
      failureReason: body.failureReason ?? null,
      payload: body,
    };
  }
}
