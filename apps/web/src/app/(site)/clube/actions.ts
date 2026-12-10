'use server';

import { redirect } from 'next/navigation';
import type { ActionResult } from '@/lib/action-result';
import { failureFrom, getApi, request } from '@/lib/api';
import { textOf } from '@/lib/form-values';
import { getSessionUser } from '@/lib/session';

// Cria a sessão de checkout do Stripe e leva a pessoa para lá; o retorno é /clube/obrigado.
export async function subscribeToClub(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  if (!(await getSessionUser())) redirect(`/entrar?next=${encodeURIComponent('/clube')}`);
  const planId = textOf(formData, 'planId');
  let checkoutUrl: string;
  try {
    const api = await getApi();
    checkoutUrl = (await request(api.POST('/v1/me/membership/checkout', { body: { planId } }))).url;
  } catch (error) {
    return failureFrom(error);
  }
  redirect(checkoutUrl);
}
