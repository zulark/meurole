import { categoryLabel, eventCategoryLabels } from '@meurole/brand';
import type { PublicEventSummaryDto } from '@meurole/contracts';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { buttonClasses } from '@/components/button-classes';
import { CatalogSkeleton } from '@/components/site/catalog-skeleton';
import { CategoryChips } from '@/components/site/category-chips';
import { DayTimeline } from '@/components/site/day-timeline';
import { EventGrid } from '@/components/site/event-card';
import { getPublicApi, request } from '@/lib/api';
import { dayRangeIso, localDateKey, longDayLabel } from '@/lib/calendar';
import { locationLabel, locationQuery, resolveLocation } from '@/lib/city';
import { eventsHref } from '@/lib/events-href';
import { getFavoriteIds } from '@/lib/favorites';
import { getSessionUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Eventos' };

const PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 50;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function single(value: string | string[] | undefined): string | null {
  const text = Array.isArray(value) ? value[0] : value;
  return text?.trim() ? text.trim() : null;
}

export default function EventsPage({ searchParams }: PageProps<'/eventos'>) {
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <EventsListing searchParams={searchParams} />
    </Suspense>
  );
}

async function EventsListing({ searchParams }: Pick<PageProps<'/eventos'>, 'searchParams'>) {
  const params = await searchParams;
  const rawCategory = single(params.categoria);
  const category = rawCategory && rawCategory in eventCategoryLabels ? rawCategory : null;
  const rawDate = single(params.data);
  const date = rawDate && DATE_PATTERN.test(rawDate) ? rawDate : null;
  const search = single(params.busca)?.slice(0, 100) ?? null;
  const page = Math.max(1, Number(single(params.pagina)) || 1);

  const publicApi = await getPublicApi();
  const selected = await resolveLocation();
  const location = locationQuery(selected);
  const range = date ? dayRangeIso(date) : {};

  const [listing, days, favoriteIds, user] = await Promise.all([
    request(
      publicApi.GET('/v1/catalog/events', {
        params: {
          query: {
            ...location,
            ...range,
            ...(category ? { category } : {}),
            ...(search ? { search } : {}),
            // Mais eventos aumenta a página única, até o máximo que a API entrega (50).
            pageSize: Math.min(MAX_PAGE_SIZE, PAGE_SIZE * page),
          },
        },
      }),
    ),
    request(
      publicApi.GET('/v1/catalog/days', {
        params: { query: { ...location, ...(category ? { category } : {}) } },
      }),
    ),
    getFavoriteIds(),
    getSessionUser(),
  ]);
  const signedIn = Boolean(user);
  const filter = { categoria: category, data: date, busca: search };
  const groups = groupByDay(listing.items);
  const hasMore = listing.items.length < listing.total;

  const heading = search
    ? `Resultados para "${search}"`
    : category
      ? categoryLabel(category)
      : 'Todos os eventos';

  return (
    <main className="largura-site flex flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
      <section className="flex flex-col gap-5">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="max-w-full font-display text-3xl leading-tight font-extrabold tracking-apertado break-words sm:text-4xl">
            {heading}
          </h1>
          <span className="font-display text-xl font-extrabold tracking-apertado sm:text-2xl">
            <span className="text-nevoa">em </span>
            <span className="text-holofote-escuro">{locationLabel(selected)}</span>
          </span>
        </div>
        <form action="/eventos" role="search" className="flex gap-2 xl:hidden">
          {category ? <input type="hidden" name="categoria" value={category} /> : null}
          <input
            type="search"
            name="busca"
            defaultValue={search ?? ''}
            placeholder="Buscar eventos"
            aria-label="Buscar eventos"
            enterKeyHint="search"
            className="h-12 min-w-0 flex-1 rounded-xl border border-linha bg-cracha px-4 text-base outline-none focus:border-grafite sm:h-11 sm:text-sm"
          />
          <button type="submit" className={`${buttonClasses('secondary')} h-12 shrink-0 sm:h-11`}>
            Buscar
          </button>
        </form>
        <CategoryChips
          selected={category}
          hrefFor={(value) => eventsHref({ ...filter, categoria: value })}
        />
        <DayTimeline
          days={days}
          selectedDate={date}
          hrefFor={(value) => eventsHref({ ...filter, data: value })}
          allHref={eventsHref({ ...filter, data: null })}
          filter={{ categoria: category, busca: search }}
        />
        {search ? (
          <Link
            href={eventsHref({ ...filter, busca: null })}
            className="-my-2 self-start py-2 text-sm font-semibold text-holofote-escuro hover:underline"
          >
            Limpar busca
          </Link>
        ) : null}
      </section>

      {groups.length === 0 ? (
        <section className="flex flex-col gap-2 rounded-cracha border border-linha bg-cracha p-6 sm:p-8">
          <h2 className="font-display text-2xl font-extrabold tracking-apertado">
            Nada encontrado com esses filtros.
          </h2>
          <p className="text-nevoa">Tente outra data, outra categoria ou outra cidade.</p>
        </section>
      ) : (
        <div className="flex flex-col gap-10 sm:gap-12">
          {groups.map((group) => (
            <section key={group.date} className="grid gap-4 sm:gap-6 lg:grid-cols-[12rem_1fr]">
              <h2 className="font-display text-xl leading-tight font-extrabold tracking-apertado sm:text-2xl lg:sticky lg:top-24 lg:self-start">
                {longDayLabel(group.date)}
                <span className="block font-sans text-sm font-semibold tracking-normal text-nevoa">
                  {group.events.length} evento{group.events.length > 1 ? 's' : ''}
                </span>
              </h2>
              <EventGrid events={group.events} favoriteIds={favoriteIds} signedIn={signedIn} />
            </section>
          ))}
        </div>
      )}

      {hasMore && PAGE_SIZE * page < MAX_PAGE_SIZE ? (
        <Link
          href={eventsHref({ ...filter, pagina: page + 1 })}
          scroll={false}
          className={`${buttonClasses('quiet')} self-center`}
        >
          Mais eventos
        </Link>
      ) : null}
    </main>
  );
}

function groupByDay(events: PublicEventSummaryDto[]) {
  const groups = new Map<string, PublicEventSummaryDto[]>();
  for (const event of events) {
    if (!event.nextSessionStartsAt) continue;
    const date = localDateKey(new Date(event.nextSessionStartsAt));
    groups.set(date, [...(groups.get(date) ?? []), event]);
  }
  return [...groups.entries()].map(([date, items]) => ({ date, events: items }));
}
