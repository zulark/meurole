import { roleLabels } from '@meurole/brand';
import { Suspense } from 'react';
import Link from 'next/link';
import { signOut } from '@/app/entrar/actions';
import { TermsGate } from '@/components/terms-gate';
import { ThemeToggle } from '@/components/theme-toggle';
import { Wordmark } from '@/components/wordmark';
import { PageSkeleton } from '@/components/page-skeleton';
import { canAccess, getMyOrganizations, requirePanelArea } from '@/lib/organization-access';
import { NavigationLinks } from './navigation-links';

export default function OrganizationLayout({
  children,
  params,
}: LayoutProps<'/o/[organizationId]'>) {
  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-wrap gap-8 p-4 sm:p-8">
      <aside className="flex w-full flex-col gap-6 sm:w-56">
        <Link href="/" aria-label="Ir para o site">
          <Wordmark />
        </Link>
        <Suspense fallback={<div className="h-16 animate-pulse rounded-xl bg-areia" />}>
          <OrganizationCard params={params} />
        </Suspense>
        <Suspense>
          <NavigationFromParams params={params} />
        </Suspense>
        <div className="mt-auto hidden flex-col items-start gap-3 sm:flex">
          <Link href="/" className="text-sm font-semibold text-nevoa hover:text-grafite">
            Ver o site
          </Link>
          <Link href="/conta" className="text-sm font-semibold text-nevoa hover:text-grafite">
            Minha conta
          </Link>
          <ThemeToggle className="-ml-2.5" />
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
      <main className="min-w-0 flex-1 basis-96">
        <Suspense fallback={<PageSkeleton />}>
          <MembershipGuard params={params}>{children}</MembershipGuard>
        </Suspense>
      </main>
    </div>
  );
}

// O conteúdo só aparece depois de confirmar que a pessoa participa da empresa.
async function MembershipGuard({
  params,
  children,
}: {
  params: Promise<{ organizationId: string }>;
  children: React.ReactNode;
}) {
  const { organizationId } = await params;
  await requirePanelArea(organizationId);
  return children;
}

async function NavigationFromParams({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  const membership = (await getMyOrganizations()).find(
    (organization) => organization.id === organizationId,
  );
  if (!membership) return null;
  const areas = (['eventos', 'reembolsos', 'portaria'] as const).filter((area) =>
    canAccess(membership.role, area),
  );
  return <NavigationLinks organizationId={organizationId} areas={areas} />;
}

async function OrganizationCard({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  const current = (await getMyOrganizations()).find(
    (organization) => organization.id === organizationId,
  );

  return (
    <div className="flex flex-col gap-1 rounded-xl bg-areia px-3.5 py-3">
      <span className="text-sm font-bold">{current?.name ?? 'Empresa'}</span>
      <span className="text-xs text-nevoa">
        {current ? roleLabels[current.role] : 'Sem acesso'}
      </span>
    </div>
  );
}
