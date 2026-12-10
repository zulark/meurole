import { ApiRequestError, createApiClient, unwrap } from '@meurole/api-client';
import { randomUUID } from 'expo-crypto';
import { mobileEnv } from './env';
import { supabase } from './supabase';

export const api = createApiClient({
  baseUrl: mobileEnv.apiUrl,
  getAccessToken: async () => (await supabase.auth.getSession()).data.session?.access_token ?? null,
});

export { ApiRequestError, unwrap };

export function newIdempotencyKey(): string {
  return randomUUID();
}

export function errorMessageOf(error: unknown): string {
  if (error instanceof ApiRequestError) return error.message;
  if (error instanceof TypeError) return 'Sem conexão com o servidor. Confira sua internet.';
  if (error instanceof Error && error.message) return error.message;
  return 'Algo deu errado. Tente novamente.';
}
