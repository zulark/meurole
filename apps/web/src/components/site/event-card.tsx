import { categoryLabel, formatCents, formatTime } from '@meurole/brand';
import type { PublicEventSummaryDto } from '@meurole/contracts';
import Link from 'next/link';
import { BigDate } from '@/components/big-date';
import { EventCover } from './event-cover';
import { FavoriteButton } from './favorite-button';

export function EventCard({
  event,
  saved,
  signedIn,
}: {
  event: PublicEventSummaryDto;
  saved: boolean;
  signedIn: boolean;
}) {
  const category = categoryLabel(event.category);
  return (
    <article className="group relative flex flex-col gap-3">
      <div className="relative aspect-[4/5] overflow-hidden rounded-cracha bg-areia">
        <EventCover
          title={event.title}
          coverImageUrl={event.coverImageUrl}
          sizes="(min-width: 1024px) 280px, (min-width: 768px) 30vw, (min-width: 360px) 45vw, 90vw"
        />
        {event.nextSessionStartsAt ? (
          <div className="absolute top-2 left-2 flex flex-col items-center rounded-xl bg-cracha px-2 py-1 shadow-sm sm:top-3 sm:left-3 sm:px-3 sm:py-1.5">
            <BigDate isoDate={event.nextSessionStartsAt} className="text-base sm:text-xl" />
            <span className="font-mono text-[10px] text-nevoa sm:text-[11px]">
              {formatTime(event.nextSessionStartsAt)}
            </span>
          </div>
        ) : null}
        <div className="absolute top-1.5 right-1.5 z-10 sm:top-2.5 sm:right-2.5">
          <FavoriteButton eventId={event.id} saved={saved} signedIn={signedIn} />
        </div>
        {event.soldOut ? (
          <span className="absolute bottom-2 left-2 rounded-lg bg-tinta px-2 py-1 font-mono text-[11px] font-semibold text-papel sm:bottom-3 sm:left-3 sm:px-2.5 sm:text-xs">
            ESGOTADO
          </span>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        {category ? (
          <span className="font-mono text-[11px] font-semibold text-holofote-escuro uppercase sm:text-xs">
            {category}
          </span>
        ) : null}
        <h3 className="line-clamp-2 font-display text-base leading-tight font-extrabold tracking-apertado break-words sm:text-lg">
          <Link href={`/evento/${event.slug}`} className="after:absolute after:inset-0">
            {event.title}
          </Link>
        </h3>
        <p className="line-clamp-1 text-xs text-nevoa sm:text-sm">
          {event.venueName} · {event.city}/{event.state}
        </p>
        <p className="text-xs font-semibold sm:text-sm">
          {event.soldOut
            ? 'Ingressos esgotados'
            : event.minPriceCents === 0
              ? 'Entrada gratuita'
              : event.minPriceCents !== null
                ? `A partir de ${formatCents(event.minPriceCents)}`
                : 'Em breve'}
        </p>
      </div>
    </article>
  );
}

export function EventGrid({
  events,
  favoriteIds,
  signedIn,
}: {
  events: PublicEventSummaryDto[];
  favoriteIds: Set<string>;
  signedIn: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-x-3 gap-y-6 min-[360px]:grid-cols-2 sm:gap-x-4 sm:gap-y-8 md:grid-cols-3 lg:grid-cols-4">
      {events.map((event) => (
        <EventCard
          key={event.id}
          event={event}
          saved={favoriteIds.has(event.id)}
          signedIn={signedIn}
        />
      ))}
    </div>
  );
}

export function EventRail({
  events,
  favoriteIds,
  signedIn,
}: {
  events: PublicEventSummaryDto[];
  favoriteIds: Set<string>;
  signedIn: boolean;
}) {
  return (
    <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:gap-5 sm:px-6">
      {events.map((event) => (
        <div
          key={event.id}
          className="w-[42vw] max-w-72 min-w-40 shrink-0 snap-start sm:w-64 lg:w-72"
        >
          <EventCard event={event} saved={favoriteIds.has(event.id)} signedIn={signedIn} />
        </div>
      ))}
    </div>
  );
}
