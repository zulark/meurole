import { cacheLife, cacheTag } from 'next/cache';

export const CATALOG_CACHE_TAG = 'catalogo';

interface CachedResponse {
  status: number;
  body: string;
  contentType: string | null;
}

// Leituras do catálogo público (sem usuário) guardadas por 30 s no servidor do site: a navegação
// não espera a API a cada clique. Disponibilidade pode atrasar até 30 s; a compra confere na API.
async function cachedCatalogGet(url: string): Promise<CachedResponse> {
  'use cache';
  cacheLife({ stale: 30, revalidate: 30, expire: 300 });
  cacheTag(CATALOG_CACHE_TAG);
  // O cache é compartilhado entre visitantes: a API reconhece o site pelo segredo e não limita.
  const internalToken = process.env.INTERNAL_API_TOKEN;
  const response = await fetch(
    url,
    internalToken ? { headers: { 'x-meurole-internal-token': internalToken } } : undefined,
  );
  // Erro do servidor não entra no cache: lança e a chamada cai na busca direta.
  if (response.status >= 500) throw new Error(`catalog ${response.status}`);
  return {
    status: response.status,
    body: await response.text(),
    contentType: response.headers.get('content-type'),
  };
}

export const cachedCatalogFetch: typeof fetch = async (input, init) => {
  const request = new Request(input, init);
  if (request.method !== 'GET') return fetch(request);
  try {
    const cached = await cachedCatalogGet(request.url);
    return new Response(cached.body, {
      status: cached.status,
      headers: cached.contentType ? { 'content-type': cached.contentType } : {},
    });
  } catch {
    return fetch(request);
  }
};
