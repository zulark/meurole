import { getApi, request } from '@/lib/api';

// Portabilidade (LGPD, art. 18, V): baixa todos os dados da conta num arquivo JSON.
export async function GET() {
  const api = await getApi();
  const data = await request(api.GET('/v1/me/data-export'));
  const day = data.generatedAt.slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="meurole-meus-dados-${day}.json"`,
      'cache-control': 'no-store',
    },
  });
}
