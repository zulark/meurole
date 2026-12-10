import 'server-only';
import type { MyMembershipDto } from '@meurole/contracts';
import { getApi } from '@/lib/api';
import { getSessionUser } from '@/lib/session';

// Assinatura mais recente de quem está logado; null para visitantes e para quem nunca assinou.
// Falha na leitura conta como sem assinatura: a página continua, e o pedido confere de novo.
export async function getMyMembership(): Promise<MyMembershipDto | null> {
  if (!(await getSessionUser())) return null;
  const api = await getApi();
  const { data } = await api.GET('/v1/me/membership');
  return data?.membership ?? null;
}

export async function isCurrentMember(): Promise<boolean> {
  return (await getMyMembership())?.current ?? false;
}
