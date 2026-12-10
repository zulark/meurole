import { redirect } from 'next/navigation';
import { getApi, request } from '@/lib/api';

// Quem ainda não aceitou a versão vigente dos termos e da política passa pelo /aceite antes de usar o painel.
export async function TermsGate() {
  const api = await getApi();
  const me = await request(api.GET('/v1/me'));
  if (me.legal.acceptanceRequired) redirect('/aceite');
  return null;
}
