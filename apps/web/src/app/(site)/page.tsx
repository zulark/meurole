import Link from 'next/link';
import { Suspense } from 'react';
import { CatalogSkeleton } from '@/components/site/catalog-skeleton';
import { CategoryTiles } from '@/components/site/category-tiles';
import { DayTimeline } from '@/components/site/day-timeline';
import { EventGrid, EventRail } from '@/components/site/event-card';
import { FeaturedCarousel } from '@/components/site/featured-carousel';
import { Marquee } from '@/components/site/marquee';
import { TicketPromo } from '@/components/site/ticket-promo';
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
        params: { query: { ...location, sort: 'popular', pageSize: 5 } },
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
    <main className="largura-site flex  flex-col gap-12 px-4 py-10 sm:px-6">
      <section className="flex flex-col gap-6">
        <h1 className="flex flex-wrap items-center gap-x-3 gap-y-2 font-display text-4xl leading-tight font-extrabold tracking-apertado sm:text-titulo">
          <span>O que fazer em</span>
          <span className="text-holofote-escuro">{locationLabel(selected)}</span>
        </h1>
        <FeaturedCarousel events={popular.items} />
      </section>

      <Marquee events={upcoming.items} />

      <section className="flex flex-col gap-5">
        <SectionHeading title="Escolha o dia" href="/eventos" />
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

      {suggestions.length > 0 ? (
        <section className="flex flex-col gap-6">
          <SectionHeading title="Para você" description="Pelo que você salvou e comprou." />
          <EventRail events={suggestions} favoriteIds={favoriteIds} signedIn={signedIn} />
        </section>
      ) : null}

      <section className="flex flex-col gap-6">
        <SectionHeading title="Por tipo de evento" />
        <CategoryTiles />
      </section>

      {upcoming.items.length > 0 ? (
        <section className="flex flex-col gap-6">
          <SectionHeading title="Próximos eventos" href={eventsHref({})} />
          <EventGrid events={upcoming.items} favoriteIds={favoriteIds} signedIn={signedIn} />
        </section>
      ) : null}

      <TicketPromo />
    </main>
  );
}
