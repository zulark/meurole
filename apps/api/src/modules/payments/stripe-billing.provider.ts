import { HttpStatus, Logger } from '@nestjs/common';
import type { MembershipStatus } from '@meurole/contracts';
import Stripe from 'stripe';
import { DomainError } from '../../platform/errors/domain-error.js';
import type {
  BillingProvider,
  CreateBillingCheckoutRequest,
  ProviderSubscription,
  ProviderSubscriptionEvent,
} from './billing-provider.js';

const SUBSCRIPTION_EVENTS: Record<string, ProviderSubscriptionEvent['kind']> = {
  'customer.subscription.created': 'subscription_updated',
  'customer.subscription.updated': 'subscription_updated',
  'customer.subscription.deleted': 'subscription_deleted',
};
const INVOICE_EVENTS: Record<string, ProviderSubscriptionEvent['kind']> = {
  'invoice.paid': 'invoice_paid',
  'invoice.payment_failed': 'invoice_payment_failed',
};

// Assinaturas do Clube Rolezeiro na conta da plataforma (sem Connect): a receita é do MeuRolê.
export class StripeBillingProvider implements BillingProvider {
  readonly name = 'stripe';
  private readonly logger = new Logger(StripeBillingProvider.name);
  private readonly stripe: Stripe;

  constructor(
    secretKey: string,
    private readonly webhookSecret: string | undefined,
  ) {
    this.stripe = new Stripe(secretKey, { maxNetworkRetries: 2, timeout: 15_000 });
  }

  async createCheckout(
    request: CreateBillingCheckoutRequest,
  ): Promise<{ url: string; customerId: string }> {
    const customerId =
      request.customerId ??
      (
        await this.stripe.customers.create(
          { email: request.email, metadata: { userId: request.userId } },
          { idempotencyKey: `${request.idempotencyKey}:customer` },
        )
      ).id;
    const session = await this.stripe.checkout.sessions.create(
      {
        mode: 'subscription',
        line_items: [{ price: request.priceId, quantity: 1 }],
        customer: customerId,
        client_reference_id: request.userId,
        subscription_data: { metadata: { userId: request.userId } },
        allowed_payment_method_types: ['card'],
        success_url: request.successUrl,
        cancel_url: request.cancelUrl,
        locale: 'pt-BR',
      },
      { idempotencyKey: request.idempotencyKey },
    );
    if (!session.url) throw new Error('Checkout do Stripe sem URL');
    return { url: session.url, customerId };
  }

  async createPortalSession(customerId: string, returnUrl: string): Promise<{ url: string }> {
    const session = await this.stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });
    return { url: session.url };
  }

  async cancelImmediately(subscriptionId: string): Promise<void> {
    try {
      await this.stripe.subscriptions.cancel(subscriptionId);
    } catch (error) {
      // Já cancelada: o webhook customer.subscription.deleted informa o estado final.
      if (error instanceof Stripe.errors.StripeInvalidRequestError) {
        this.logger.warn({ subscriptionId, message: error.message }, 'cancelamento ignorado');
        return;
      }
      throw error;
    }
  }

  async refundLatestPayment(subscriptionId: string, idempotencyKey: string): Promise<void> {
    const subscription = await this.stripe.subscriptions.retrieve(subscriptionId);
    const invoiceId = idOf(subscription.latest_invoice);
    if (!invoiceId) return;
    const invoicePayments = await this.stripe.invoicePayments.list({
      invoice: invoiceId,
      status: 'paid',
      limit: 10,
    });
    const paymentIntentId = invoicePayments.data
      .map((invoicePayment) => idOf(invoicePayment.payment.payment_intent))
      .find((id): id is string => Boolean(id));
    if (!paymentIntentId) return;
    await this.stripe.refunds.create(
      { payment_intent: paymentIntentId, metadata: { subscriptionId, reason: 'withdrawal' } },
      { idempotencyKey },
    );
  }

  parseWebhook(rawBody: Buffer, signature: string | undefined): ProviderSubscriptionEvent {
    if (!this.webhookSecret) {
      throw new DomainError(
        'webhook_not_configured',
        'STRIPE_BILLING_WEBHOOK_SECRET não configurado.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(rawBody, signature ?? '', this.webhookSecret);
    } catch {
      throw new DomainError('invalid_signature', 'Assinatura do webhook inválida.', 400);
    }
    return normalizeStripeBillingEvent(event);
  }
}

export function normalizeStripeBillingEvent(event: Stripe.Event): ProviderSubscriptionEvent {
  const base: ProviderSubscriptionEvent = {
    eventId: event.id,
    kind: 'ignored',
    providerType: event.type,
    subscriptionId: null,
    customerId: null,
    userId: null,
    subscription: null,
    billingReason: null,
    payload: event,
  };

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.mode !== 'subscription') return base;
    return {
      ...base,
      kind: 'checkout_completed',
      subscriptionId: idOf(session.subscription),
      customerId: idOf(session.customer),
      userId: session.client_reference_id,
    };
  }

  const subscriptionKind = SUBSCRIPTION_EVENTS[event.type];
  if (subscriptionKind) {
    const subscription = toProviderSubscription(event.data.object as Stripe.Subscription);
    return {
      ...base,
      kind: subscriptionKind,
      subscriptionId: subscription.subscriptionId,
      customerId: subscription.customerId,
      userId: subscription.userId,
      subscription,
    };
  }

  const invoiceKind = INVOICE_EVENTS[event.type];
  if (invoiceKind) {
    const invoice = event.data.object as Stripe.Invoice;
    const subscriptionId = idOf(invoice.parent?.subscription_details?.subscription ?? null);
    if (!subscriptionId) return base;
    return {
      ...base,
      kind: invoiceKind,
      subscriptionId,
      customerId: idOf(invoice.customer),
      userId: invoice.parent?.subscription_details?.metadata?.userId ?? null,
      billingReason: invoice.billing_reason,
    };
  }

  return base;
}

export function toProviderSubscription(subscription: Stripe.Subscription): ProviderSubscription {
  // Desde a API 2025-03-31 o período fica nos itens; o clube tem um item por assinatura.
  const item = subscription.items.data[0];
  return {
    subscriptionId: subscription.id,
    customerId: idOf(subscription.customer) ?? '',
    status: toMembershipStatus(subscription.status),
    priceId: item?.price.id ?? null,
    userId: subscription.metadata?.userId ?? null,
    currentPeriodStart: fromUnixSeconds(item?.current_period_start),
    currentPeriodEnd: fromUnixSeconds(item?.current_period_end),
    cancelAtPeriodEnd: subscription.cancel_at_period_end || subscription.cancel_at !== null,
    startedAt: fromUnixSeconds(subscription.start_date),
    canceledAt: fromUnixSeconds(subscription.canceled_at),
    endedAt: fromUnixSeconds(subscription.ended_at),
  };
}

// trialing não é oferecido, mas conta como ativa. unpaid e paused não dão vantagens.
export function toMembershipStatus(status: Stripe.Subscription.Status): MembershipStatus {
  switch (status) {
    case 'active':
    case 'trialing':
      return 'active';
    case 'past_due':
      return 'past_due';
    case 'incomplete':
      return 'incomplete';
    case 'canceled':
      return 'canceled';
    default:
      return 'expired';
  }
}

function fromUnixSeconds(seconds: number | null | undefined): Date | null {
  return typeof seconds === 'number' ? new Date(seconds * 1000) : null;
}

function idOf(reference: string | { id: string } | null | undefined): string | null {
  if (!reference) return null;
  return typeof reference === 'string' ? reference : reference.id;
}

// Sem chave configurada a API sobe, mas o clube responde 503.
export class UnconfiguredBillingProvider implements BillingProvider {
  readonly name = 'stripe';

  private unavailable(): never {
    throw new DomainError(
      'billing_unavailable',
      'Assinaturas não configuradas (STRIPE_SECRET_KEY).',
      HttpStatus.SERVICE_UNAVAILABLE,
    );
  }

  createCheckout(): Promise<{ url: string; customerId: string }> {
    this.unavailable();
  }

  createPortalSession(): Promise<{ url: string }> {
    this.unavailable();
  }

  cancelImmediately(): Promise<void> {
    this.unavailable();
  }

  refundLatestPayment(): Promise<void> {
    this.unavailable();
  }

  parseWebhook(): ProviderSubscriptionEvent {
    this.unavailable();
  }
}
