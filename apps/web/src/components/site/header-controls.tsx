'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';

type Panel = 'search' | 'menu' | null;

const iconButton =
  'flex size-11 shrink-0 items-center justify-center rounded-xl text-grafite transition-colors hover:bg-areia aria-expanded:bg-areia';

// Busca e menu do cabeçalho quando não cabem na barra: um painel aberto por vez, logo abaixo dela.
export function HeaderControls({
  menu,
  desktopMenuLabel,
  children,
}: {
  menu: ReactNode;
  desktopMenuLabel?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const rootRef = useRef<HTMLDivElement>(null);
  const [panel, setPanel] = useState<Panel>(null);
  // A lista de eventos já tem a própria busca abaixo de xl.
  const showSearch = pathname !== '/eventos';

  useEffect(() => {
    if (!panel) return;
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setPanel(null);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setPanel(null);
    }
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [panel]);

  const toggle = (next: Exclude<Panel, null>) =>
    setPanel((current) => (current === next ? null : next));

  function closeOnLink(event: MouseEvent<HTMLElement>) {
    if ((event.target as HTMLElement).closest('a')) setPanel(null);
  }

  return (
    <div ref={rootRef} className="contents">
      {showSearch ? (
        <button
          type="button"
          onClick={() => toggle('search')}
          aria-expanded={panel === 'search'}
          aria-controls="busca-cabecalho"
          aria-label="Buscar eventos"
          className={`${iconButton} xl:hidden`}
        >
          <svg
            viewBox="0 0 24 24"
            className="size-5 fill-none stroke-current"
            strokeWidth={2}
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4.5 4.5" />
          </svg>
        </button>
      ) : null}

      {children}

      <div className={`lg:relative ${desktopMenuLabel ? '' : 'lg:hidden'}`}>
        <button
          type="button"
          onClick={() => toggle('menu')}
          aria-expanded={panel === 'menu'}
          aria-controls="menu-cabecalho"
          aria-label={panel === 'menu' ? 'Fechar menu' : 'Abrir menu'}
          className={`${iconButton} ${desktopMenuLabel ? 'lg:w-auto lg:gap-1.5 lg:bg-areia lg:px-3 lg:hover:bg-linha' : ''}`}
        >
          {desktopMenuLabel ? (
            <span className="hidden text-sm font-semibold lg:inline">{desktopMenuLabel}</span>
          ) : null}
          <svg
            viewBox="0 0 24 24"
            className={`size-5 fill-none stroke-current ${desktopMenuLabel ? 'lg:size-4' : ''}`}
            strokeWidth={2}
            strokeLinecap="round"
            aria-hidden="true"
          >
            {panel === 'menu' ? (
              <path d="M6 6l12 12M18 6 6 18" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>
        {panel === 'menu' ? (
          <div
            id="menu-cabecalho"
            onClick={closeOnLink}
            className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-linha bg-camarim shadow-cordao lg:top-[calc(100%+0.5rem)] lg:left-auto lg:w-64 lg:rounded-cracha lg:border lg:bg-cracha"
          >
            <nav
              aria-label="Menu"
              className="largura-site flex flex-col gap-1 px-4 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-6 lg:p-2"
            >
              {menu}
            </nav>
          </div>
        ) : null}
      </div>

      {panel === 'search' ? (
        <div
          id="busca-cabecalho"
          className="absolute inset-x-0 top-full border-b border-linha bg-camarim shadow-cordao"
        >
          <form
            action="/eventos"
            role="search"
            onSubmit={() => setPanel(null)}
            className="largura-site flex gap-2 px-4 py-3 sm:px-6"
          >
            <input
              type="search"
              name="busca"
              placeholder="Show, festa, peça…"
              aria-label="Buscar eventos"
              enterKeyHint="search"
              autoFocus
              className="h-12 min-w-0 flex-1 rounded-xl border border-linha bg-cracha px-4 text-base font-normal outline-none focus:border-grafite"
            />
            <button
              type="submit"
              className="h-12 shrink-0 rounded-xl bg-grafite px-5 text-sm font-bold text-camarim hover:bg-grafite-suave"
            >
              Buscar
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
