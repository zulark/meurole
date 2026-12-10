import { roleLabels } from '@meurole/brand';
import { Suspense } from 'react';
import Link from 'next/link';
import { signOut } from '@/app/entrar/actions';
import { TermsGate } from '@/components/terms-gate';
import { Wordmark } from '@/components/wordmark';
import { getApi, request } from '@/lib/api';
import { NavigationLinks } from './navigation-links';

export default function OrganizationLayout({
  children,
  params,
}: LayoutProps<'/o/[organizationId]'>) {
  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-wrap gap-8 p-4 sm:p-8">
      <aside className="flex w-full flex-col gap-6 sm:w-56">
        <Wordmark />
        <Suspense fallback={<div className="h-16 animate-pulse rounded-xl bg-areia" />}>
          <OrganizationCard params={params} />
        </Suspense>
        <Suspense>
          <NavigationFromParams params={params} />
        </Suspense>
        <div className="mt-auto hidden flex-col items-start gap-3 sm:flex">
          <Link href="/conta" className="text-sm font-semibold text-nevoa hover:text-grafite">
            Minha conta
          </Link>
          <form action={signOut}>
            <button type="submit" className="text-sm font-semibold text-nevoa hover:text-grafite">
              Sair
            </button>
          </form>
        </div>
        <Suspense>
          <TermsGate />
        </Suspense>
      </aside>
      <main className="min-w-0 flex-1 basis-96">{children}</main>
    </div>
  );
}

async function NavigationFromParams({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  return <NavigationLinks organizationId={organizationId} />;
}

async function OrganizationCard({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  const api = await getApi();
  const organizations = await request(api.GET('/v1/organizations'));
  const current = organizations.find((organization) => organization.id === organizationId);

  return (
    <div className="flex flex-col gap-1 rounded-xl bg-areia px-3.5 py-3">
      <span className="text-sm font-bold">{current?.name ?? 'Empresa'}</span>
      <span className="text-xs text-nevoa">
        {current ? roleLabels[current.role] : 'Sem acesso'}
      </span>
    </div>
  );
}
