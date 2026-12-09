import createClient, { type Client } from 'openapi-fetch';
import type { components, paths } from './schema.js';

export type { components, paths };
export type Schemas = components['schemas'];
export type ApiErrorBody = Schemas['ApiError'];
export type MeurolApiClient = Client<paths>;

export interface ApiClientOptions {
  baseUrl: string;
  // Token atual do Supabase Auth; null nas chamadas públicas (catálogo).
  getAccessToken: () => Promise<string | null> | string | null;
  fetch?: typeof fetch;
}

export function createApiClient(options: ApiClientOptions): MeurolApiClient {
  const client = createClient<paths>({ baseUrl: options.baseUrl, fetch: options.fetch });
  client.use({
    async onRequest({ request }) {
      const accessToken = await options.getAccessToken();
      if (accessToken) request.headers.set('authorization', `Bearer ${accessToken}`);
      return request;
    },
  });
  return client;
}

// Erro de regra de negócio vindo da API: o código (ex.: sold_out) decide a mensagem na tela.
export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

interface FetchResult<Data> {
  data?: Data;
  error?: unknown;
  response: Response;
}

// Devolve os dados ou lança ApiRequestError, para usar com React Query e afins.
export async function unwrap<Data>(request: Promise<FetchResult<Data>>): Promise<Data> {
  const { data, error, response } = await request;
  if (error !== undefined || !response.ok) {
    const body = (error ?? {}) as Partial<ApiErrorBody>;
    throw new ApiRequestError(
      response.status,
      body.code ?? 'unexpected_error',
      body.message ?? `Falha na requisição (${response.status}).`,
      body.details,
    );
  }
  return data as Data;
}
