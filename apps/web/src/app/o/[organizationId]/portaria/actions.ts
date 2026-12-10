'use server';

import { ApiRequestError } from '@meurole/api-client';
import type { CheckInResultDto } from '@meurole/contracts';
import { getApi, request } from '@/lib/api';

export type CheckInOutcome =
  | { ok: true; result: CheckInResultDto }
  | { ok: false; code: string; message: string; usedAt: string | null };

export async function checkIn(organizationId: string, code: string): Promise<CheckInOutcome> {
  try {
    const api = await getApi();
    const result = await request(
      api.POST('/v1/organizations/{organizationId}/check-ins', {
        params: { path: { organizationId } },
        body: { code: code.trim().slice(0, 200) },
      }),
    );
    return { ok: true, result };
  } catch (error) {
    if (!(error instanceof ApiRequestError)) throw error;
    const details = error.details as { usedAt?: string | null } | undefined;
    return { ok: false, code: error.code, message: error.message, usedAt: details?.usedAt ?? null };
  }
}
