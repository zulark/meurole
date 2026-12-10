import type { PublicOrganizerDto } from '@meurole/contracts';
import Image from 'next/image';
import Link from 'next/link';
import { InstagramLink } from '@/components/site/instagram-link';
import { OrganizerAvatar } from '@/components/site/organizer-avatar';

export function OrganizerCard({
  organizer,
  currentEventId,
  className = '',
}: {
  organizer: PublicOrganizerDto;
  currentEventId: string;
  className?: string;
}) {
  const others = organizer.events.filter((event) => event.id !== currentEventId).slice(0, 3);
  const href = `/produtora/${organizer.slug}`;
  return (
    <section
      className={`flex flex-col gap-4 rounded-cracha border border-linha bg-cracha p-5 ${className}`}
      aria-labelledby="produtora"
    >
      <div className="flex items-center gap-4">
        <OrganizerAvatar name={organizer.name} />
        <div className="min-w-0 flex-1">
          <span className="text-xs font-semibold text-nevoa uppercase">Produzido por</span>
          <h2
            id="produtora"
            className="font-display text-xl leading-tight font-extrabold tracking-apertado text-balance break-words"
          >
            <Link href={href} className="hover:underline">
              {organizer.name}
            </Link>
          </h2>
          <span className="text-sm text-nevoa">
            {organizer.upcomingEventCount} evento{organizer.upcomingEventCount === 1 ? '' : 's'} à
            venda
          </span>
        </div>
        {organizer.instagramHandle ? (
          <InstagramLink
            handle={organizer.instagramHandle}
            showHandle={false}
            className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-linha hover:border-grafite"
          />
        ) : null}
      </div>
      {others.length > 0 ? (
        <ul className="grid grid-cols-3 gap-2 sm:gap-3">
          {others.map((event) => (
            <li key={event.id}>
              <Link
                href={`/evento/${event.slug}`}
                className="group relative block aspect-[4/5] overflow-hidden rounded-xl bg-areia"
                title={event.title}
              >
                {event.coverImageUrl ? (
                  <Image
                    src={event.coverImageUrl}
                    alt={event.title}
                    fill
                    sizes="(min-width: 1024px) 140px, 30vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <span className="absolute inset-0 flex items-end p-2 text-xs font-semibold">
                    {event.title}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <Link
        href={href}
        className="-my-2 inline-flex min-h-11 items-center self-start text-sm font-bold text-holofote-escuro hover:underline"
      >
        Ver todos os eventos da produtora →
      </Link>
    </section>
  );
}
