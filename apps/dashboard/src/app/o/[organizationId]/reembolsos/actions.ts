'use server';

import { refresh } from 'next/cache';
import type { ActionResult } from '@/lib/action-result';
import { failureFrom, getApi, request } from '@/lib/api';

interface RefundReference {
  organizationId: string;
  refundId: string;
}

export async function approveRefund({
  organizationId,
  refundId,
}: RefundReference): Promise<ActionResult> {
  try {
    const api = await getApi();
    await request(
      api.POST('/v1/organizations/{organizationId}/refunds/{refundId}/approve', {
        params: { path: { organizationId, refundId } },
      }),
    );
  } catch (error) {
    return failureFrom(error);
  }
  refresh();
  return { ok: true, message: 'Reembolso aprovado. O estorno é enviado ao meio de pagamento.' };
}

export async function retryRefund({
  organizationId,
  refundId,
}: RefundReference): Promise<ActionResult> {
  try {
    const api = await getApi();
    await request(
      api.POST('/v1/organizations/{organizationId}/refunds/{refundId}/retry', {
        params: { path: { organizationId, refundId } },
      }),
    );
  } catch (error) {
    return failureFrom(error);
  }
  refresh();
  return { ok: true, message: 'Nova tentativa de estorno enviada.' };
}

export async function rejectRefund(
  reference: RefundReference,
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const reason = String(formData.get('reason') ?? '').trim();
  if (reason.length < 3) return { ok: false, message: 'Explique o motivo para o comprador.' };
  try {
    const api = await getApi();
    await request(
      api.POST('/v1/organizations/{organizationId}/refunds/{refundId}/reject', {
        params: {
          path: { organizationId: reference.organizationId, refundId: reference.refundId },
        },
        body: { reason },
      }),
    );
  } catch (error) {
    return failureFrom(error);
  }
  refresh();
  return { ok: true, message: 'Reembolso recusado.' };
}
