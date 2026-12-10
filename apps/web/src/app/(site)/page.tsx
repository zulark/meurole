import Link from 'next/link';
import { Suspense } from 'react';
import { CatalogSkeleton } from '@/components/site/catalog-skeleton';
import { CategoryChips } from '@/components/site/category-chips';
import { DayTimeline } from '@/components/site/day-timeline';
import { EventGrid, EventRail } from '@/components/site/event-card';
import { SectionHeading } from '@/components/site/section-heading';
import { buttonClasses } from '@/components/button-classes';
import { getApi, getPublicApi, request } from '@/lib/api';
import { locationLabel, locationQuery, resolveLocation } from '@/lib/city';
import { eventsHref } from '@/lib/events-href';
import { getFavoriteIds } from '@/lib/favorites';
import { getSessionUser } from '@/lib/session';

export default function HomePage() {
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const publicApi = await getPublicApi();
  const selected = await resolveLocation();
  const location = locationQuery(selected);
  const user = await getSessionUser();

  const [popular, upcoming, days, favoriteIds, suggestions] = await Promise.all([
    request(
      publicApi.GET('/v1/catalog/events', {
        params: { query: { ...location, sort: 'popular', pageSize: 8 } },
      }),
    ),
    request(
      publicApi.GET('/v1/catalog/events', {
        params: { query: { ...location, sort: 'date', pageSize: 12 } },
      }),
    ),
    request(publicApi.GET('/v1/catalog/days', { params: { query: location } })),
    getFavoriteIds(),
    user
      ? (await getApi())
          .GET('/v1/me/suggestions', { params: { query: location } })
          .then((result) => result.data ?? [])
      : Promise.resolve([]),
  ]);
  const signedIn = Boolean(user);

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-12 px-5 py-10 sm:px-8">
      <section className="flex flex-col gap-6">
        <h1 className="flex flex-wrap items-center gap-x-3 gap-y-2 font-display text-4xl leading-tight font-extrabold tracking-apertado sm:text-titulo">
          <span>O que fazer em</span>
          <span className="text-holofote-escuro">{locationLabel(selected)}</span>
        </h1>
        <CategoryChips
          selected={null}
          hrefFor={(category) => eventsHref({ categoria: category })}
        />
        <DayTimeline
          days={days}
          selectedDate={null}
          hrefFor={(date) => eventsHref({ data: date })}
          allHref="/eventos"
        />
      </section>

      {upcoming.total === 0 ? (
        <section className="flex flex-col items-start gap-4 rounded-cracha border border-linha bg-cracha p-8">
          <h2 className="font-display text-2xl font-extrabold tracking-apertado">
            Nenhum evento à venda por aqui ainda.
          </h2>
          <p className="text-nevoa">
            Produz eventos? Cadastre sua empresa e publique o primeiro em poucos minutos.
          </p>
          <Link href="/entrar/empresa" className={buttonClasses('primary')}>
            Vender ingressos
          </Link>
        </section>
      ) : null}

      {popular.items.length > 0 ? (
        <section className="flex flex-col gap-6">
          <SectionHeading
            title="Em alta"
            description="Os que mais estão vendendo."
            href={eventsHref({})}
          />
          <EventRail events={popular.items} favoriteIds={favoriteIds} signedIn={signedIn} />
        </section>
      ) : null}

      {suggestions.length > 0 ? (
        <section className="flex flex-col gap-6">
          <SectionHeading title="Para você" description="Pelo que você salvou e comprou." />
          <EventRail events={suggestions} favoriteIds={favoriteIds} signedIn={signedIn} />
        </section>
      ) : null}

      {upcoming.items.length > 0 ? (
        <section className="flex flex-col gap-6">
          <SectionHeading title="Próximos eventos" href={eventsHref({})} />
          <EventGrid events={upcoming.items} favoriteIds={favoriteIds} signedIn={signedIn} />
        </section>
      ) : null}

      <section className="flex flex-col items-start gap-4 overflow-hidden rounded-cracha bg-cortina p-8 text-papel sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-2xl font-extrabold tracking-apertado">
            Produz eventos?
          </h2>
          <p className="text-papel/75">
            Venda com fila virtual, lotes, pré-venda e controle de entrada pelo celular.
          </p>
        </div>
        <Link href="/entrar/empresa" className={buttonClasses('primary')}>
          Acessar o painel
        </Link>
      </section>
    </main>
  );
}
