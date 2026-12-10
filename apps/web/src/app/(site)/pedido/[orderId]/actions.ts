'use server';

import type { PaymentSessionDto } from '@meurole/contracts';
import { refresh } from 'next/cache';
import { randomUUID } from 'node:crypto';
import type { ActionResult } from '@/lib/action-result';
import { failureFrom, getApi, request } from '@/lib/api';

export type PaymentResult = { ok: true; session: PaymentSessionDto } | ActionResult;

export async function startPayment(
  orderId: string,
  method: 'pix' | 'card',
): Promise<PaymentResult> {
  try {
    const api = await getApi();
    const session = await request(
      api.POST('/v1/orders/{orderId}/payments', {
        params: { path: { orderId }, header: { 'Idempotency-Key': randomUUID() } },
        body: { method },
      }),
    );
    return { ok: true, session };
  } catch (error) {
    return failureFrom(error);
  }
}

export async function cancelOrder(orderId: string): Promise<ActionResult> {
  try {
    const api = await getApi();
    await request(api.POST('/v1/orders/{orderId}/cancel', { params: { path: { orderId } } }));
    refresh();
    return { ok: true, message: 'Pedido cancelado. Os ingressos voltaram para a venda.' };
  } catch (error) {
    return failureFrom(error);
  }
}

export async function requestRefund(
  orderId: string,
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const reason = String(formData.get('reason') ?? '')
    .trim()
    .slice(0, 500);
  try {
    const api = await getApi();
    const refund = await request(
      api.POST('/v1/orders/{orderId}/refunds', {
        params: { path: { orderId }, header: { 'Idempotency-Key': randomUUID() } },
        body: reason ? { reason } : {},
      }),
    );
    refresh();
    return {
      ok: true,
      message:
        refund.status === 'requested'
          ? 'Pedido de reembolso enviado. A produção vai analisar.'
          : 'Reembolso aprovado. O valor volta pela mesma forma de pagamento.',
    };
  } catch (error) {
    return failureFrom(error);
  }
}
