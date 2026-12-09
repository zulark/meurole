import { randomUUID } from 'node:crypto';
import { DomainError } from '../../src/platform/errors/domain-error.js';
import type {
  CreatePaymentRequest,
  PaymentProvider,
  ProviderPayment,
  ProviderPaymentEvent,
} from '../../src/modules/payments/payment-provider.js';

export const FAKE_WEBHOOK_SIGNATURE = 'fake-signature';

export interface FakeWebhookBody {
  id: string;
  kind: ProviderPaymentEvent['kind'];
  providerPaymentId: string;
  failureReason?: string;
}

// Provedor em memória: registra o que a API pediu e aceita webhooks com uma assinatura fixa.
export class FakePaymentProvider implements PaymentProvider {
  readonly name = 'stripe';
  readonly created: CreatePaymentRequest[] = [];
  readonly canceled: string[] = [];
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

  parseWebhook(rawBody: Buffer, signature: string | undefined): ProviderPaymentEvent {
    if (signature !== FAKE_WEBHOOK_SIGNATURE) {
      throw new DomainError('invalid_signature', 'Assinatura do webhook inválida.', 400);
    }
    const body = JSON.parse(rawBody.toString('utf8')) as FakeWebhookBody;
    return {
      eventId: body.id,
      kind: body.kind,
      providerType: `fake.${body.kind}`,
      providerPaymentId: body.providerPaymentId,
      failureReason: body.failureReason ?? null,
      payload: body,
    };
  }
}
