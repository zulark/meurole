import 'server-only';
import { getApi } from '@/lib/api';
import { getSessionUser } from '@/lib/session';

// IDs dos eventos salvos por quem está logado; vazio para visitantes.
export async function getFavoriteIds(): Promise<Set<string>> {
  if (!(await getSessionUser())) return new Set();
  const api = await getApi();
  const { data } = await api.GET('/v1/me/favorites');
  return new Set((data ?? []).map((event) => event.id));
}
