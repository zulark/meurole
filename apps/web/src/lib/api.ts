import 'server-only';
import { createApiClient, unwrap, ApiRequestError } from '@meurole/api-client';
import { io } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ActionResult } from '@/lib/action-result';
import { cachedCatalogFetch } from '@/lib/catalog-cache';
import { getWebEnv } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

// Dados da API são sempre do momento da requisição. O io() tira essas leituras do
// prerender (build e prefetch de navegação), onde o Math.random() do openapi-fetch é proibido.
export async function getApi() {
  await io();
  const supabase = await createSupabaseServerClient();
  return createApiClient({
    baseUrl: getWebEnv().apiUrl,
    fetch: await visitorFetch(),
    getAccessToken: async () =>
      (await supabase.auth.getSession()).data.session?.access_token ?? null,
  });
}

// Catálogo público: não lê cookies nem manda token, e as leituras passam pelo cache de 30 s.
export async function getPublicApi() {
  await io();
  return createApiClient({
    baseUrl: getWebEnv().apiUrl,
    getAccessToken: async () => null,
    fetch: cachedCatalogFetch,
  });
}

// A API limita requisições por IP; sem isso, todo visitante anônimo contaria como o servidor do site.
async function visitorFetch(): Promise<typeof fetch | undefined> {
  const internalToken = getWebEnv().internalApiToken;
  if (!internalToken) return undefined;
  const requestHeaders = await headers();
  const visitorIp =
    requestHeaders.get('true-client-ip') ??
    requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (!visitorIp) return undefined;
  return (input, init) => {
    const request = new Request(input, init);
    request.headers.set('x-meurole-internal-token', internalToken);
    request.headers.set('x-meurole-client-ip', visitorIp);
    return fetch(request);
  };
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

// Como request, mas devolve null quando o recurso não existe (404).
export async function requestOrNull<Data>(
  call: Promise<{ data?: Data; error?: unknown; response: Response }>,
) {
  try {
    return await request(call);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) return null;
    throw error;
  }
}

// Erro de regra de negócio vira mensagem no formulário; qualquer outro sobe para o error.tsx.
export function failureFrom(error: unknown): ActionResult {
  if (error instanceof ApiRequestError)
    return { ok: false, message: error.message, code: error.code };
  throw error;
}
