import { Global, Module } from '@nestjs/common';
import { ENV } from '../../platform/config/config.module.js';
import type { Env } from '../../platform/config/env.js';
import { BILLING_PROVIDER } from './billing-provider.js';
import { PAYMENT_PROVIDER } from './payment-provider.js';
import { StripeBillingProvider, UnconfiguredBillingProvider } from './stripe-billing.provider.js';
import { StripePaymentProvider, UnconfiguredPaymentProvider } from './stripe-payment.provider.js';

@Global()
@Module({
  providers: [
    {
      provide: PAYMENT_PROVIDER,
      inject: [ENV],
      useFactory: (env: Env) =>
        env.STRIPE_SECRET_KEY
          ? new StripePaymentProvider(env.STRIPE_SECRET_KEY, env.STRIPE_WEBHOOK_SECRET)
          : new UnconfiguredPaymentProvider(),
    },
    {
      provide: BILLING_PROVIDER,
      inject: [ENV],
      useFactory: (env: Env) =>
        env.STRIPE_SECRET_KEY
          ? new StripeBillingProvider(env.STRIPE_SECRET_KEY, env.STRIPE_BILLING_WEBHOOK_SECRET)
          : new UnconfiguredBillingProvider(),
    },
  ],
  exports: [PAYMENT_PROVIDER, BILLING_PROVIDER],
})
export class PaymentProviderModule {}
