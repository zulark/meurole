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
    <div className="mx-auto flex min-h-screen max-w-7xl flex-wrap gap-6 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:gap-8 sm:p-8">
      <aside className="flex w-full flex-col gap-4 sm:w-56 sm:gap-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            aria-label="Ir para o site"
            className="-mx-1 flex h-11 items-center rounded-lg px-1"
          >
            <Wordmark />
          </Link>
          <ThemeToggle className="sm:hidden" />
        </div>
        <Suspense fallback={<div className="h-16 animate-pulse rounded-xl bg-areia" />}>
          <OrganizationCard params={params} />
        </Suspense>
        <Suspense>
          <NavigationFromParams params={params} />
        </Suspense>
        <div className="mt-auto hidden flex-col items-start gap-3 sm:flex">
          <AccountLinks />
          <ThemeToggle className="-ml-2.5" />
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
      {/* No celular os links da conta vão para o fim da página, depois do conteúdo. */}
      <div className="flex w-full flex-wrap items-center gap-x-6 border-t border-linha pt-2 sm:hidden">
        <AccountLinks />
      </div>
    </div>
  );
}

function AccountLinks() {
  const linkClasses = 'py-3 text-sm font-semibold text-nevoa hover:text-grafite sm:py-0';
  return (
    <>
      <Link href="/" className={linkClasses}>
        Ver o site
      </Link>
      <Link href="/conta" className={linkClasses}>
        Minha conta
      </Link>
      <form action={signOut}>
        <button type="submit" className={linkClasses}>
          Sair
        </button>
      </form>
    </>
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
