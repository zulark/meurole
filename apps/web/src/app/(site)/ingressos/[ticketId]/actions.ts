'use server';

import { ApiRequestError } from '@meurole/api-client';
import type { TicketCodeDto } from '@meurole/contracts';
import { getApi, request } from '@/lib/api';

export async function currentTicketCode(
  ticketId: string,
): Promise<TicketCodeDto | { error: string }> {
  try {
    const api = await getApi();
    return await request(
      api.GET('/v1/me/tickets/{ticketId}/code', { params: { path: { ticketId } } }),
    );
  } catch (error) {
    if (error instanceof ApiRequestError) return { error: error.message };
    throw error;
  }
}
