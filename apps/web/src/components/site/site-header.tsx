import Link from 'next/link';
import { Suspense } from 'react';
import { ThemeToggle } from '@/components/theme-toggle';
import { Wordmark } from '@/components/wordmark';
import { getCatalogCities, resolveLocation } from '@/lib/city';
import { getMyOrganizations } from '@/lib/organization-access';
import { getSessionUser } from '@/lib/session';
import { HeaderControls } from './header-controls';
import { LocationPicker } from './location-picker';

const desktopLinkClasses =
  'hidden h-10 items-center rounded-lg px-2.5 hover:bg-areia lg:flex xl:px-3';
const menuItemClasses =
  'flex min-h-12 items-center rounded-xl px-3 text-base font-semibold hover:bg-areia lg:min-h-10 lg:text-sm';

// No celular a barra fixa fica só com marca, busca, acesso e menu; estado e cidade rolam junto com a página.
export function SiteHeader() {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-linha bg-camarim/90 backdrop-blur">
        <div className="largura-site flex min-h-15 items-center gap-x-3 px-4 py-2 sm:px-6 md:gap-x-4 lg:min-h-16">
          <Link
            href="/"
            aria-label="Início"
            className="-mx-1 flex h-11 shrink-0 items-center rounded-lg px-1"
          >
            <Wordmark />
          </Link>
          <div className="hidden md:block">
            <Suspense fallback={<LocationFallback />}>
              <HeaderLocation />
            </Suspense>
          </div>
          <form action="/eventos" className="hidden min-w-0 flex-1 xl:block" role="search">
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
          <div className="ml-auto flex items-center gap-1 text-sm font-semibold lg:gap-1.5">
            <Suspense fallback={<span className="h-11 w-28" />}>
              <HeaderNavigation />
            </Suspense>
          </div>
        </div>
      </header>
      <div className="border-b border-linha md:hidden">
        <div className="largura-site px-4 py-2.5 sm:px-6">
          <Suspense fallback={<LocationFallback />}>
            <HeaderLocation />
          </Suspense>
        </div>
      </div>
    </>
  );
}

function LocationFallback() {
  return <div className="h-11 w-full rounded-xl bg-areia md:h-10 md:w-72" />;
}

async function HeaderLocation() {
  const [cities, selected] = await Promise.all([getCatalogCities(), resolveLocation()]);
  return (
    <LocationPicker cities={cities} selectedState={selected.state} selectedCity={selected.city} />
  );
}

async function HeaderNavigation() {
  const user = await getSessionUser();
  const organizations = user ? await getMyOrganizations() : [];

  const sharedItems = (
    <>
      <Link href="/eventos" className={`${menuItemClasses} lg:hidden`}>
        Eventos
      </Link>
      <Link href="/clube" className={`${menuItemClasses} lg:hidden`}>
        Clube
      </Link>
    </>
  );
  const themeItem = (
    <div className="mt-1 border-t border-linha pt-1 lg:hidden">
      <ThemeToggle showLabel className={`${menuItemClasses} w-full`} />
    </div>
  );

  if (!user)
    return (
      <HeaderControls
        menu={
          <>
            {sharedItems}
            <Link href="/entrar/empresa" className={menuItemClasses}>
              Para empresas
            </Link>
            {themeItem}
          </>
        }
      >
        <ThemeToggle className="hidden lg:flex" />
        <Link href="/eventos" className={desktopLinkClasses}>
          Eventos
        </Link>
        <Link href="/clube" className={desktopLinkClasses}>
          Clube
        </Link>
        <Link href="/entrar/empresa" className={desktopLinkClasses}>
          Para empresas
        </Link>
        <Link
          href="/entrar"
          className="flex h-11 shrink-0 items-center rounded-xl bg-grafite px-4 text-camarim hover:bg-grafite-suave lg:h-10"
        >
          Entrar
        </Link>
      </HeaderControls>
    );

  return (
    <HeaderControls
      desktopMenuLabel="Conta"
      menu={
        <>
          {sharedItems}
          <Link href="/favoritos" className={menuItemClasses}>
            Favoritos
          </Link>
          {organizations.length > 0 ? (
            <Link href="/painel" className={menuItemClasses}>
              Painel da empresa
            </Link>
          ) : null}
          <Link href="/conta" className={menuItemClasses}>
            Minha conta
          </Link>
          {themeItem}
        </>
      }
    >
      <ThemeToggle className="hidden lg:flex" />
      <Link href="/eventos" className={desktopLinkClasses}>
        Eventos
      </Link>
      <Link href="/clube" className={desktopLinkClasses}>
        Clube
      </Link>
      <Link
        href="/ingressos"
        className="flex h-11 shrink-0 items-center rounded-xl bg-grafite px-4 text-camarim hover:bg-grafite-suave lg:h-10"
      >
        Ingressos
      </Link>
    </HeaderControls>
  );
}
