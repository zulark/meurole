import type { CreateOrderInput, OrderDto, QueueStatusDto } from '@meurole/contracts';
import { ApiRequestError, api, newIdempotencyKey, unwrap } from './api';

export type CheckoutOutcome =
  { kind: 'order'; order: OrderDto } | { kind: 'queue'; status: QueueStatusDto };

type OrderBody = Omit<CreateOrderInput, 'tickets'> & {
  tickets: {
    ticketTypeId: string;
    priceVariant: 'full' | 'half';
    holder?: { name: string; cpf: string };
  }[];
};

async function placeOrder(body: OrderBody, admissionToken?: string): Promise<OrderDto> {
  return unwrap(
    api.POST('/v1/orders', {
      params: {
        header: {
          'Idempotency-Key': newIdempotencyKey(),
          ...(admissionToken ? { 'X-Admission-Token': admissionToken } : {}),
        },
      },
      body,
    }),
  );
}

export async function readQueueStatus(sessionId: string): Promise<QueueStatusDto> {
  return unwrap(api.GET('/v1/sessions/{sessionId}/queue', { params: { path: { sessionId } } }));
}

async function outcomeFromQueue(body: OrderBody, status: QueueStatusDto): Promise<CheckoutOutcome> {
  if (status.state === 'admitted' && status.admissionToken) {
    return { kind: 'order', order: await placeOrder(body, status.admissionToken) };
  }
  if (status.state === 'not_required') return { kind: 'order', order: await placeOrder(body) };
  return { kind: 'queue', status };
}

// Tenta comprar direto; se a sessão tem fila virtual, entra nela e devolve a posição.
export async function startCheckout(body: OrderBody): Promise<CheckoutOutcome> {
  try {
    return { kind: 'order', order: await placeOrder(body) };
  } catch (error) {
    if (!(error instanceof ApiRequestError) || error.code !== 'admission_required') throw error;
  }
  const status = await unwrap(
    api.POST('/v1/sessions/{sessionId}/queue', { params: { path: { sessionId: body.sessionId } } }),
  );
  return outcomeFromQueue(body, status);
}

// Chamado quando o polling da fila mostra que chegou a vez.
export async function continueCheckoutFromQueue(
  body: OrderBody,
  status: QueueStatusDto,
): Promise<CheckoutOutcome> {
  return outcomeFromQueue(body, status);
}

export type { OrderBody };
