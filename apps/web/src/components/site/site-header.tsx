import Link from 'next/link';
import { Suspense } from 'react';
import { ThemeToggle } from '@/components/theme-toggle';
import { Wordmark } from '@/components/wordmark';
import { getCatalogCities, resolveLocation } from '@/lib/city';
import { LocationPicker } from './location-picker';
import { getMyOrganizations } from '@/lib/organization-access';
import { getSessionUser } from '@/lib/session';

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-linha bg-camarim/90 backdrop-blur">
      <div className="largura-site flex min-h-16  flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <Link href="/" aria-label="Início">
          <Wordmark />
        </Link>
        <div className="order-last w-full md:order-none md:w-auto">
          <Suspense fallback={<div className="h-10 w-40 rounded-xl bg-areia" />}>
            <HeaderLocation />
          </Suspense>
        </div>
        <form action="/eventos" className="hidden flex-1 lg:block" role="search">
          <label className="relative block max-w-md">
            <span className="sr-only">Buscar eventos</span>
            <input
              type="search"
              name="busca"
              placeholder="Buscar show, festa, peça…"
              className="h-10 w-full rounded-xl border border-linha bg-cracha px-4 text-sm outline-none focus:border-grafite"
            />
          </label>
        </form>
        <nav className="ml-auto flex items-center gap-1 text-sm font-semibold sm:gap-2">
          <ThemeToggle />
          <Link href="/eventos" className="rounded-lg px-3 py-2 hover:bg-areia">
            Eventos
          </Link>
          <Link href="/clube" className="hidden rounded-lg px-3 py-2 hover:bg-areia sm:block">
            Clube
          </Link>
          <Suspense fallback={<span className="w-20" />}>
            <AccountLinks />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}

async function HeaderLocation() {
  const [cities, selected] = await Promise.all([getCatalogCities(), resolveLocation()]);
  return (
    <LocationPicker cities={cities} selectedState={selected.state} selectedCity={selected.city} />
  );
}

async function AccountLinks() {
  const user = await getSessionUser();
  if (!user)
    return (
      <>
        <Link
          href="/entrar/empresa"
          className="hidden rounded-lg px-3 py-2 hover:bg-areia sm:block"
        >
          Para empresas
        </Link>
        <Link
          href="/entrar"
          className="rounded-xl bg-grafite px-4 py-2 text-camarim hover:bg-grafite-suave"
        >
          Entrar
        </Link>
      </>
    );
  const organizations = await getMyOrganizations();
  return (
    <>
      <Link href="/favoritos" className="hidden rounded-lg px-3 py-2 hover:bg-areia sm:block">
        Favoritos
      </Link>
      <Link href="/ingressos" className="rounded-lg px-3 py-2 hover:bg-areia">
        Ingressos
      </Link>
      {organizations.length > 0 ? (
        <Link href="/painel" className="hidden rounded-lg px-3 py-2 hover:bg-areia sm:block">
          Painel
        </Link>
      ) : null}
      <Link href="/conta" className="rounded-xl bg-areia px-3 py-2 hover:bg-linha">
        Conta
      </Link>
    </>
  );
}
