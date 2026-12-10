import 'server-only';
import { createApiClient, unwrap, ApiRequestError } from '@meurole/api-client';
import { io } from 'next/cache';
import { redirect } from 'next/navigation';
import type { ActionResult } from '@/lib/action-result';
import { getDashboardEnv } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

// Dados da API são sempre do momento da requisição. O io() tira essas leituras do
// prerender (build e prefetch de navegação), onde o Math.random() do openapi-fetch é proibido.
export async function getApi() {
  await io();
  const supabase = await createSupabaseServerClient();
  return createApiClient({
    baseUrl: getDashboardEnv().apiUrl,
    getAccessToken: async () =>
      (await supabase.auth.getSession()).data.session?.access_token ?? null,
  });
}

// Lê da API; sessão vencida ou ausente volta para o login.
export async function request<Data>(
  call: Promise<{ data?: Data; error?: unknown; response: Response }>,
) {
  try {
    return await unwrap(call);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 401) redirect('/entrar');
    throw error;
  }
}

// Erro de regra de negócio vira mensagem no formulário; qualquer outro sobe para o error.tsx.
export function failureFrom(error: unknown): ActionResult {
  if (error instanceof ApiRequestError) return { ok: false, message: error.message };
  throw error;
}
