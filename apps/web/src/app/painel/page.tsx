import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/page-skeleton';
import { getApi, request } from '@/lib/api';
import { getMyOrganizations } from '@/lib/organization-access';

// Entrada do painel: leva para a primeira empresa ou para o cadastro de uma.
export default function PanelEntryPage() {
  return (
    <main className="mx-auto max-w-5xl p-4 sm:p-8">
      <Suspense fallback={<PageSkeleton />}>
        <RedirectToOrganization />
      </Suspense>
    </main>
  );
}

async function RedirectToOrganization(): Promise<never> {
  const api = await getApi();
  const me = await request(api.GET('/v1/me'));
  if (me.legal.acceptanceRequired) redirect('/aceite');
  const [firstOrganization] = await getMyOrganizations();
  redirect(firstOrganization ? `/o/${firstOrganization.id}/eventos` : '/empresas');
}
