import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { buttonClasses } from '@/components/button-classes';
import { CatalogSkeleton } from '@/components/site/catalog-skeleton';
import { EventGrid } from '@/components/site/event-card';
import { getApi, request } from '@/lib/api';

export const metadata: Metadata = { title: 'Favoritos' };

export default function FavoritesPage() {
  return (
    <main className="largura-site flex flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
      <h1 className="font-display text-4xl leading-none font-extrabold tracking-apertado sm:text-titulo">
        Favoritos
      </h1>
      <Suspense fallback={<CatalogSkeleton />}>
        <FavoriteList />
      </Suspense>
    </main>
  );
}

async function FavoriteList() {
  const api = await getApi();
  const favorites = await request(api.GET('/v1/me/favorites'));
  if (favorites.length === 0)
    return (
      <section className="flex flex-col items-start gap-4 rounded-cracha border border-linha bg-cracha p-6 sm:p-8">
        <p className="font-display text-2xl font-extrabold tracking-apertado">
          Você ainda não salvou nenhum evento.
        </p>
        <p className="text-nevoa">
          Use o coração de um evento para guardar e receber sugestões parecidas.
        </p>
        <Link href="/eventos" className={buttonClasses('primary')}>
          Explorar eventos
        </Link>
      </section>
    );
  return (
    <EventGrid
      events={favorites}
      favoriteIds={new Set(favorites.map((event) => event.id))}
      signedIn
    />
  );
}
