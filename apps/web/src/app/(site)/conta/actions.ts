'use server';

import { phoneToE164 } from '@meurole/brand';
import { isValidCpf } from '@meurole/contracts';
import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import type { ActionResult } from '@/lib/action-result';
import { failureFrom, getApi, request } from '@/lib/api';
import { textOf } from '@/lib/form-values';
import { recordMarketingConsent } from '@/lib/legal-consents';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function updateProfile(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const fullName = textOf(formData, 'fullName').replace(/\s+/g, ' ');
  const cpf = textOf(formData, 'cpf');
  const phone = textOf(formData, 'phone');
  const values = { fullName, cpf, phone };

  if (fullName.split(' ').length < 2)
    return { ok: false, message: 'Informe nome e sobrenome.', values };
  if (cpf && !isValidCpf(cpf))
    return { ok: false, message: 'CPF inválido. Confira os números.', values };
  const phoneInE164 = phoneToE164(phone);
  if (!phoneInE164) return { ok: false, message: 'Informe o celular com DDD.', values };

  try {
    const api = await getApi();
    await request(
      api.PUT('/v1/me/profile', {
        body: { fullName, phone: phoneInE164, ...(cpf ? { cpf } : {}) },
      }),
    );
  } catch (error) {
    return { ...failureFrom(error), values };
  }
  refresh();
  return { ok: true, message: 'Dados salvos.' };
}

export async function setMarketingConsent(formData: FormData) {
  await recordMarketingConsent(formData.get('granted') === 'true');
  refresh();
}

export async function deleteAccount(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const confirmEmail = textOf(formData, 'confirmEmail').toLowerCase();
  try {
    const api = await getApi();
    await request(api.POST('/v1/me/deletion', { body: { confirmEmail } }));
  } catch (error) {
    return failureFrom(error);
  }
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect('/conta-excluida');
}

export async function openMembershipPortal(): Promise<ActionResult> {
  let portalUrl: string;
  try {
    const api = await getApi();
    portalUrl = (await request(api.POST('/v1/me/membership/portal'))).url;
  } catch (error) {
    return failureFrom(error);
  }
  redirect(portalUrl);
}

// Arrependimento: dentro dos 7 dias, cancela na hora e devolve o valor integral.
export async function withdrawMembership(): Promise<ActionResult> {
  try {
    const api = await getApi();
    await request(api.POST('/v1/me/membership/cancel'));
  } catch (error) {
    return failureFrom(error);
  }
  refresh();
  return {
    ok: true,
    message:
      'Assinatura cancelada. O estorno do valor integral já foi pedido e aparece na fatura do cartão em alguns dias úteis.',
  };
}
