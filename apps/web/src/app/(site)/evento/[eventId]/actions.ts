'use server';

import { ApiRequestError } from '@meurole/api-client';
import type { QueueStatusDto } from '@meurole/contracts';
import { randomUUID } from 'node:crypto';
import { getApi, request } from '@/lib/api';

export interface OrderBody {
  sessionId: string;
  salesWindowId: string;
  accessCode?: string;
  tickets: {
    ticketTypeId: string;
    priceVariant: 'full' | 'half';
    holder?: { name: string; cpf: string };
  }[];
}

export type CheckoutResult =
  | { kind: 'order'; orderId: string }
  | { kind: 'queue'; status: QueueStatusDto }
  | { kind: 'error'; message: string; code: string };

async function placeOrder(body: OrderBody, admissionToken?: string): Promise<CheckoutResult> {
  const api = await getApi();
  const order = await request(
    api.POST('/v1/orders', {
      params: {
        header: {
          'Idempotency-Key': randomUUID(),
          ...(admissionToken ? { 'X-Admission-Token': admissionToken } : {}),
        },
      },
      body,
    }),
  );
  return { kind: 'order', orderId: order.id };
}

async function fromQueueStatus(body: OrderBody, status: QueueStatusDto): Promise<CheckoutResult> {
  if (status.state === 'admitted' && status.admissionToken)
    return placeOrder(body, status.admissionToken);
  if (status.state === 'not_required') return placeOrder(body);
  return { kind: 'queue', status };
}

function asResult(error: unknown): CheckoutResult {
  if (error instanceof ApiRequestError)
    return { kind: 'error', message: error.message, code: error.code };
  throw error;
}

// Tenta comprar direto; se a sessão tem fila virtual, entra nela e devolve a posição.
export async function startCheckout(body: OrderBody): Promise<CheckoutResult> {
  try {
    return await placeOrder(body);
  } catch (error) {
    if (!(error instanceof ApiRequestError) || error.code !== 'admission_required')
      return asResult(error);
  }
  try {
    const api = await getApi();
    const status = await request(
      api.POST('/v1/sessions/{sessionId}/queue', {
        params: { path: { sessionId: body.sessionId } },
      }),
    );
    return await fromQueueStatus(body, status);
  } catch (error) {
    return asResult(error);
  }
}

// Chamado de tempos em tempos enquanto a pessoa espera na fila.
export async function continueFromQueue(body: OrderBody): Promise<CheckoutResult> {
  try {
    const api = await getApi();
    const status = await request(
      api.GET('/v1/sessions/{sessionId}/queue', {
        params: { path: { sessionId: body.sessionId } },
      }),
    );
    return await fromQueueStatus(body, status);
  } catch (error) {
    return asResult(error);
  }
}
