import { Global, Module } from '@nestjs/common';
import { ENV } from '../../platform/config/config.module.js';
import type { Env } from '../../platform/config/env.js';
import { PAYMENT_PROVIDER } from './payment-provider.js';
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
  ],
  exports: [PAYMENT_PROVIDER],
})
export class PaymentProviderModule {}
