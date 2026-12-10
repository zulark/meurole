'use server';

import { phoneToE164 } from '@meurole/brand';
import { isValidCpf } from '@meurole/contracts';
// import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ActionResult } from '@/lib/action-result';
import { getApi } from '@/lib/api';
import { checkboxOf, textOf } from '@/lib/form-values';
import { recordLegalAcceptance } from '@/lib/legal-consents';
import { safeNextPath } from '@/lib/safe-next-path';
import { createSupabaseServerClient } from '@/lib/supabase/server';

// Confirmação de e-mail desligada no Supabase por enquanto: o envio confiável exige SMTP próprio.
// Para religar (Authentication → Sign In / Providers → Confirm email), descomente as linhas
// marcadas com "confirmação de e-mail" neste arquivo. Sem sessão logo após o cadastro,
// o aceite dos termos e o perfil ficam para o primeiro login (/aceite e /conta cuidam disso).

const authErrorMessages: Record<string, string> = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  // confirmação de e-mail
  // email_not_confirmed: 'Confirme seu e-mail pelo link que enviamos antes de entrar.',
  user_already_exists: 'Já existe uma conta com este e-mail.',
  weak_password: 'Senha fraca. Use pelo menos 8 caracteres, com letras e números.',
  over_email_send_rate_limit: 'Muitas tentativas. Aguarde alguns minutos.',
  over_request_rate_limit: 'Muitas tentativas. Aguarde alguns minutos.',
};

function authMessage(code: string | undefined, fallback: string) {
  return (code && authErrorMessages[code]) || fallback;
}

function emailOf(formData: FormData) {
  return textOf(formData, 'email').toLowerCase();
}

export async function signIn(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const email = emailOf(formData);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: String(formData.get('password') ?? ''),
  });
  if (error)
    return {
      ok: false,
      message: authMessage(error.code, 'Não foi possível entrar. Tente novamente.'),
      values: { email },
    };
  redirect(safeNextPath(formData.get('next')));
}

interface SignUpInput {
  fullName: string;
  cpf: string;
  phone: string;
  email: string;
  password: string;
  passwordConfirmation: string;
  acceptedLegal: boolean;
  marketing: boolean;
}

function signUpProblem(input: SignUpInput): string | null {
  if (input.fullName.split(' ').length < 2) return 'Informe nome e sobrenome.';
  if (!isValidCpf(input.cpf)) return 'CPF inválido. Confira os números.';
  if (!phoneToE164(input.phone)) return 'Informe o celular com DDD.';
  if (input.password.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
  if (!/[a-zA-Z]/.test(input.password) || !/\d/.test(input.password))
    return 'Use letras e números na senha.';
  if (input.password !== input.passwordConfirmation) return 'As senhas não conferem.';
  if (!input.acceptedLegal)
    return 'Para criar a conta, aceite os Termos de Uso e a Política de Privacidade.';
  return null;
}

export async function signUp(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const input: SignUpInput = {
    fullName: textOf(formData, 'fullName').replace(/\s+/g, ' '),
    cpf: textOf(formData, 'cpf'),
    phone: textOf(formData, 'phone'),
    email: emailOf(formData),
    password: String(formData.get('password') ?? ''),
    passwordConfirmation: String(formData.get('passwordConfirmation') ?? ''),
    acceptedLegal: checkboxOf(formData, 'acceptedLegal'),
    marketing: checkboxOf(formData, 'marketing'),
  };
  const values = {
    fullName: input.fullName,
    cpf: input.cpf,
    phone: input.phone,
    email: input.email,
    acceptedLegal: input.acceptedLegal ? 'on' : '',
    marketing: input.marketing ? 'on' : '',
  };

  const problem = signUpProblem(input);
  if (problem) return { ok: false, message: problem, values };

  const supabase = await createSupabaseServerClient();
  // confirmação de e-mail
  // const origin = (await headers()).get('origin') ?? 'http://localhost:3000';
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: { full_name: input.fullName },
      // confirmação de e-mail: o link volta para /auth/confirmar, que já entra e redireciona.
      // emailRedirectTo: `${origin}/auth/confirmar`,
    },
  });
  if (error)
    return {
      ok: false,
      message: authMessage(error.code, 'Não foi possível criar a conta.'),
      values,
    };

  // confirmação de e-mail
  // if (!data.session) {
  //   return {
  //     ok: true,
  //     message: 'Conta criada. Enviamos um link de confirmação para o seu e-mail.',
  //   };
  // }
  if (!data.session)
    return { ok: true, message: 'Conta criada. Entre com seu e-mail e senha.', values };

  const profileSaved = await completeAccountSetup(input);
  redirect(profileSaved ? safeNextPath(formData.get('next')) : '/conta?pendente=perfil');
}

// Aceite primeiro: é ele que libera o painel. Se o perfil falhar (CPF já usado em outra
// conta, por exemplo), a conta segue criada e a pessoa corrige os dados em /conta.
async function completeAccountSetup(input: SignUpInput): Promise<boolean> {
  await recordLegalAcceptance(input.marketing);
  const api = await getApi();
  const { error } = await api.PUT('/v1/me/profile', {
    body: { fullName: input.fullName, cpf: input.cpf, phone: phoneToE164(input.phone)! },
  });
  return !error;
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect('/');
}
