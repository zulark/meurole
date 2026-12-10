import { initPaymentSheet, presentPaymentSheet, StripeProvider } from '@stripe/stripe-react-native';
import { colors } from '@meurole/brand';
import type { ReactNode } from 'react';
import { mobileEnv } from './env';

export function PaymentsProvider({ children }: { children: ReactNode }) {
  return (
    <StripeProvider publishableKey={mobileEnv.stripePublishableKey} urlScheme="meurole">
      <>{children}</>
    </StripeProvider>
  );
}

export const cardPaymentsAvailable = Boolean(mobileEnv.stripePublishableKey);

export async function payWithCard(
  clientSecret: string,
): Promise<'paid' | 'canceled' | { error: string }> {
  const initResult = await initPaymentSheet({
    paymentIntentClientSecret: clientSecret,
    merchantDisplayName: 'MeuRolê',
    returnURL: 'meurole://stripe-redirect',
    appearance: {
      colors: {
        primary: colors.holofote,
        background: colors.cracha,
        componentText: colors.grafite,
      },
      shapes: { borderRadius: 12 },
    },
  });
  if (initResult.error) return { error: initResult.error.message };

  const presentResult = await presentPaymentSheet();
  if (presentResult.error) {
    return presentResult.error.code === 'Canceled'
      ? 'canceled'
      : { error: presentResult.error.message };
  }
  return 'paid';
}
