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
          sizes="(min-width: 1024px) 280px, (min-width: 640px) 45vw, 90vw"
        />
        {event.nextSessionStartsAt ? (
          <div className="absolute top-3 left-3 flex flex-col items-center rounded-xl bg-cracha px-3 py-1.5 shadow-sm">
            <BigDate isoDate={event.nextSessionStartsAt} className="text-xl" />
            <span className="font-mono text-[11px] text-nevoa">
              {formatTime(event.nextSessionStartsAt)}
            </span>
          </div>
        ) : null}
        <div className="absolute top-3 right-3 z-10">
          <FavoriteButton eventId={event.id} saved={saved} signedIn={signedIn} />
        </div>
        {event.soldOut ? (
          <span className="absolute bottom-3 left-3 rounded-lg bg-grafite px-2.5 py-1 font-mono text-xs font-semibold text-camarim">
            ESGOTADO
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-1">
        {category ? (
          <span className="font-mono text-xs font-semibold text-holofote-escuro uppercase">
            {category}
          </span>
        ) : null}
        <h3 className="line-clamp-2 font-display text-lg leading-tight font-extrabold tracking-apertado">
          <Link href={`/evento/${event.id}`} className="after:absolute after:inset-0">
            {event.title}
          </Link>
        </h3>
        <p className="line-clamp-1 text-sm text-nevoa">
          {event.venueName} · {event.city}/{event.state}
        </p>
        <p className="text-sm font-semibold">
          {event.soldOut
            ? 'Ingressos esgotados'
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
    <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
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
    <div className="-mx-5 flex snap-x scroll-px-5 gap-5 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:scroll-px-8 sm:px-8">
      {events.map((event) => (
        <div key={event.id} className="w-64 shrink-0 snap-start sm:w-72">
          <EventCard event={event} saved={favoriteIds.has(event.id)} signedIn={signedIn} />
        </div>
      ))}
    </div>
  );
}
