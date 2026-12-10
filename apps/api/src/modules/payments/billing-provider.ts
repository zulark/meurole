import type { MembershipStatus } from '@meurole/contracts';

export const BILLING_PROVIDER = Symbol('BILLING_PROVIDER');

export interface CreateBillingCheckoutRequest {
  userId: string;
  customerId: string | null;
  email: string;
  priceId: string;
  successUrl: string;
  cancelUrl: string;
  idempotencyKey: string;
}

// Retrato normalizado da assinatura no provedor, como veio no evento.
export interface ProviderSubscription {
  subscriptionId: string;
  customerId: string;
  status: MembershipStatus;
  priceId: string | null;
  // Gravado no metadata da assinatura pelo checkout.
  userId: string | null;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  startedAt: Date | null;
  canceledAt: Date | null;
  endedAt: Date | null;
}

export type ProviderSubscriptionEventKind =
  | 'checkout_completed'
  | 'subscription_updated'
  | 'subscription_deleted'
  | 'invoice_paid'
  | 'invoice_payment_failed'
  | 'ignored';

// Evento normalizado: o domínio nunca vê objetos do Stripe.
export interface ProviderSubscriptionEvent {
  eventId: string;
  kind: ProviderSubscriptionEventKind;
  providerType: string;
  subscriptionId: string | null;
  customerId: string | null;
  userId: string | null;
  // Presente nos eventos customer.subscription.*.
  subscription: ProviderSubscription | null;
  // Motivo da fatura (subscription_create, subscription_cycle…), nos eventos de fatura.
  billingReason: string | null;
  payload: unknown;
}

export interface BillingProvider {
  readonly name: string;
  createCheckout(
    request: CreateBillingCheckoutRequest,
  ): Promise<{ url: string; customerId: string }>;
  createPortalSession(customerId: string, returnUrl: string): Promise<{ url: string }>;
  cancelImmediately(subscriptionId: string): Promise<void>;
  // Arrependimento: devolve integralmente o último pagamento da assinatura.
  refundLatestPayment(subscriptionId: string, idempotencyKey: string): Promise<void>;
  parseWebhook(rawBody: Buffer, signature: string | undefined): ProviderSubscriptionEvent;
}
