'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ActionResult } from '@/lib/action-result';
import { getApi } from '@/lib/api';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const authErrorMessages: Record<string, string> = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  email_not_confirmed: 'Confirme seu e-mail pelo link que enviamos antes de entrar.',
  user_already_exists: 'Já existe uma conta com este e-mail.',
  weak_password: 'Use uma senha com pelo menos 8 caracteres.',
  over_email_send_rate_limit: 'Muitas tentativas. Aguarde alguns minutos.',
};

function authMessage(code: string | undefined, fallback: string) {
  return (code && authErrorMessages[code]) || fallback;
}

// O nome digitado no cadastro vai para o perfil no primeiro acesso (depois da confirmação do e-mail).
async function ensureProfileName(fullName: unknown) {
  if (typeof fullName !== 'string' || fullName.trim().length < 3) return;
  const api = await getApi();
  const { data: me } = await api.GET('/v1/me');
  if (me && !me.profile?.fullName)
    await api.PUT('/v1/me/profile', { body: { fullName: fullName.trim() } });
}

function credentialsFrom(formData: FormData) {
  return {
    email: String(formData.get('email') ?? '')
      .trim()
      .toLowerCase(),
    password: String(formData.get('password') ?? ''),
  };
}

export async function signIn(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword(credentialsFrom(formData));
  if (error)
    return {
      ok: false,
      message: authMessage(error.code, 'Não foi possível entrar. Tente novamente.'),
    };
  await ensureProfileName(data.user.user_metadata.full_name);
  redirect('/');
}

export async function signUp(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const fullName = String(formData.get('fullName') ?? '').trim();
  if (fullName.length < 3) return { ok: false, message: 'Informe seu nome completo.' };

  const supabase = await createSupabaseServerClient();
  const origin = (await headers()).get('origin') ?? 'http://localhost:3000';
  const { data, error } = await supabase.auth.signUp({
    ...credentialsFrom(formData),
    options: { emailRedirectTo: `${origin}/auth/confirmar`, data: { full_name: fullName } },
  });
  if (error)
    return { ok: false, message: authMessage(error.code, 'Não foi possível criar a conta.') };

  if (!data.session) {
    return {
      ok: true,
      message: 'Conta criada. Enviamos um link de confirmação para o seu e-mail.',
    };
  }
  await ensureProfileName(fullName);
  redirect('/');
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect('/entrar');
}
