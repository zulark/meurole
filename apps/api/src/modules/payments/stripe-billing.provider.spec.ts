import type Stripe from 'stripe';
import {
  normalizeStripeBillingEvent,
  toMembershipStatus,
  toProviderSubscription,
} from './stripe-billing.provider.js';

const periodStart = 1_800_000_000;
const periodEnd = periodStart + 30 * 86_400;

function subscription(overrides: Partial<Stripe.Subscription> = {}): Stripe.Subscription {
  return {
    id: 'sub_1',
    customer: 'cus_1',
    status: 'active',
    metadata: { userId: 'user-1' },
    cancel_at_period_end: false,
    cancel_at: null,
    start_date: periodStart,
    canceled_at: null,
    ended_at: null,
    items: {
      data: [
        {
          price: { id: 'price_rolezeiro_month' },
          current_period_start: periodStart,
          current_period_end: periodEnd,
        },
      ],
    },
    ...overrides,
  } as unknown as Stripe.Subscription;
}

function event(type: string, object: unknown): Stripe.Event {
  return { id: 'evt_1', type, data: { object } } as unknown as Stripe.Event;
}

describe('toMembershipStatus', () => {
  it.each([
    ['active', 'active'],
    ['trialing', 'active'],
    ['past_due', 'past_due'],
    ['incomplete', 'incomplete'],
    ['canceled', 'canceled'],
    ['incomplete_expired', 'expired'],
    ['unpaid', 'expired'],
    ['paused', 'expired'],
  ] as const)('%s vira %s', (stripeStatus, membershipStatus) => {
    expect(toMembershipStatus(stripeStatus)).toBe(membershipStatus);
  });
});

describe('toProviderSubscription', () => {
  it('lê o período e o price do item da assinatura', () => {
    expect(toProviderSubscription(subscription())).toEqual({
      subscriptionId: 'sub_1',
      customerId: 'cus_1',
      status: 'active',
      priceId: 'price_rolezeiro_month',
      userId: 'user-1',
      currentPeriodStart: new Date(periodStart * 1000),
      currentPeriodEnd: new Date(periodEnd * 1000),
      cancelAtPeriodEnd: false,
      startedAt: new Date(periodStart * 1000),
      canceledAt: null,
      endedAt: null,
    });
  });

  it('cancelamento agendado (cancel_at) conta como fim de período', () => {
    expect(toProviderSubscription(subscription({ cancel_at: periodEnd })).cancelAtPeriodEnd).toBe(
      true,
    );
  });
});

describe('normalizeStripeBillingEvent', () => {
  it('customer.subscription.* traz a assinatura normalizada', () => {
    const normalized = normalizeStripeBillingEvent(
      event('customer.subscription.updated', subscription({ status: 'past_due' })),
    );
    expect(normalized).toMatchObject({
      eventId: 'evt_1',
      kind: 'subscription_updated',
      subscriptionId: 'sub_1',
      customerId: 'cus_1',
      userId: 'user-1',
      subscription: { status: 'past_due' },
    });
  });

  it('customer.subscription.deleted vira subscription_deleted', () => {
    const normalized = normalizeStripeBillingEvent(
      event('customer.subscription.deleted', subscription({ status: 'canceled' })),
    );
    expect(normalized.kind).toBe('subscription_deleted');
  });

  it('checkout de assinatura guarda cliente e conta', () => {
    const normalized = normalizeStripeBillingEvent(
      event('checkout.session.completed', {
        mode: 'subscription',
        subscription: 'sub_1',
        customer: { id: 'cus_1' },
        client_reference_id: 'user-1',
      }),
    );
    expect(normalized).toMatchObject({
      kind: 'checkout_completed',
      subscriptionId: 'sub_1',
      customerId: 'cus_1',
      userId: 'user-1',
    });
  });

  it('checkout de pagamento avulso é ignorado', () => {
    const normalized = normalizeStripeBillingEvent(
      event('checkout.session.completed', { mode: 'payment' }),
    );
    expect(normalized.kind).toBe('ignored');
  });

  it('fatura de assinatura traz o motivo da cobrança', () => {
    const normalized = normalizeStripeBillingEvent(
      event('invoice.paid', {
        customer: 'cus_1',
        billing_reason: 'subscription_cycle',
        parent: { subscription_details: { subscription: 'sub_1', metadata: { userId: 'user-1' } } },
      }),
    );
    expect(normalized).toMatchObject({
      kind: 'invoice_paid',
      subscriptionId: 'sub_1',
      billingReason: 'subscription_cycle',
    });
  });

  it('fatura sem assinatura e eventos desconhecidos são ignorados', () => {
    expect(normalizeStripeBillingEvent(event('invoice.paid', { parent: null })).kind).toBe(
      'ignored',
    );
    expect(normalizeStripeBillingEvent(event('customer.created', {})).kind).toBe('ignored');
  });
});
