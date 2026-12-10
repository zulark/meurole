import { randomUUID } from 'node:crypto';
import type {
  BillingProvider,
  CreateBillingCheckoutRequest,
  ProviderSubscription,
  ProviderSubscriptionEvent,
} from '../../src/modules/payments/billing-provider.js';
import { DomainError } from '../../src/platform/errors/domain-error.js';
import { FAKE_WEBHOOK_SIGNATURE } from './fake-payment-provider.js';

// Corpo dos webhooks falsos: o evento já normalizado, com datas em ISO.
export interface FakeBillingWebhookBody {
  id: string;
  kind: ProviderSubscriptionEvent['kind'];
  subscriptionId?: string;
  customerId?: string;
  userId?: string;
  billingReason?: string;
  subscription?: Omit<
    ProviderSubscription,
    'currentPeriodStart' | 'currentPeriodEnd' | 'startedAt' | 'canceledAt' | 'endedAt'
  > & {
    currentPeriodStart?: string | null;
    currentPeriodEnd?: string | null;
    startedAt?: string | null;
    canceledAt?: string | null;
    endedAt?: string | null;
  };
}

const toDate = (value: string | null | undefined) => (value ? new Date(value) : null);

// Cobrança recorrente em memória: registra o que a API pediu e aceita webhooks com assinatura fixa.
export class FakeBillingProvider implements BillingProvider {
  readonly name = 'stripe';
  readonly checkouts: CreateBillingCheckoutRequest[] = [];
  readonly portalSessions: { customerId: string; returnUrl: string }[] = [];
  readonly canceled: string[] = [];
  readonly refunded: { subscriptionId: string; idempotencyKey: string }[] = [];

  async createCheckout(
    request: CreateBillingCheckoutRequest,
  ): Promise<{ url: string; customerId: string }> {
    this.checkouts.push(request);
    const customerId = request.customerId ?? `cus_fake_${randomUUID()}`;
    return { url: `https://checkout.stripe.test/c/${randomUUID()}`, customerId };
  }

  async createPortalSession(customerId: string, returnUrl: string): Promise<{ url: string }> {
    this.portalSessions.push({ customerId, returnUrl });
    return { url: `https://billing.stripe.test/p/${customerId}` };
  }

  async cancelImmediately(subscriptionId: string): Promise<void> {
    this.canceled.push(subscriptionId);
  }

  async refundLatestPayment(subscriptionId: string, idempotencyKey: string): Promise<void> {
    if (this.refunded.some((refund) => refund.idempotencyKey === idempotencyKey)) return;
    this.refunded.push({ subscriptionId, idempotencyKey });
  }

  parseWebhook(rawBody: Buffer, signature: string | undefined): ProviderSubscriptionEvent {
    if (signature !== FAKE_WEBHOOK_SIGNATURE) {
      throw new DomainError('invalid_signature', 'Assinatura do webhook inválida.', 400);
    }
    const body = JSON.parse(rawBody.toString('utf8')) as FakeBillingWebhookBody;
    const subscription: ProviderSubscription | null = body.subscription
      ? {
          ...body.subscription,
          currentPeriodStart: toDate(body.subscription.currentPeriodStart),
          currentPeriodEnd: toDate(body.subscription.currentPeriodEnd),
          startedAt: toDate(body.subscription.startedAt),
          canceledAt: toDate(body.subscription.canceledAt),
          endedAt: toDate(body.subscription.endedAt),
        }
      : null;
    return {
      eventId: body.id,
      kind: body.kind,
      providerType: `fake.${body.kind}`,
      subscriptionId: body.subscriptionId ?? subscription?.subscriptionId ?? null,
      customerId: body.customerId ?? subscription?.customerId ?? null,
      userId: body.userId ?? subscription?.userId ?? null,
      subscription,
      billingReason: body.billingReason ?? null,
      payload: body,
    };
  }
}
