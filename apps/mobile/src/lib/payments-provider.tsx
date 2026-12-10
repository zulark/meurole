import type { ReactNode } from 'react';

// Na web não há SDK nativo do Stripe: o pagamento com cartão fica só no app.
export function PaymentsProvider({ children }: { children: ReactNode }) {
  return children;
}

export const cardPaymentsAvailable = false;

export async function payWithCard(
  _clientSecret: string,
): Promise<'paid' | 'canceled' | { error: string }> {
  return { error: 'Pagamento com cartão disponível apenas no app.' };
}
