import { formatDayMonth } from '@meurole/brand';
import type { PublicEventSummaryDto } from '@meurole/contracts';
import Link from 'next/link';

function Spark() {
  return (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden="true">
      <path
        d="M8 0c.6 4.6 2.4 6.8 8 8-5.6 1.2-7.4 3.4-8 8-.6-4.6-2.4-6.8-8-8 5.6-1.2 7.4-3.4 8-8z"
        fill="currentColor"
      />
    </svg>
  );
}

// Letreiro de palco: as próximas datas passando numa fita. A segunda cópia só fecha o laço.
export function Marquee({ events }: { events: PublicEventSummaryDto[] }) {
  const items = events.filter((event) => event.nextSessionStartsAt);
  if (items.length === 0) return null;
  const strip = (copy: boolean) => (
    <ul className="flex shrink-0 items-center gap-6 pr-6" aria-hidden={copy || undefined}>
      {items.map((event) => (
        <li key={event.id} className="flex items-center gap-6">
          <Link
            href={`/evento/${event.slug}`}
            tabIndex={copy ? -1 : undefined}
            className="-my-2 flex items-baseline gap-2 py-2 whitespace-nowrap hover:underline"
          >
            <span className="font-mono text-sm font-semibold">
              {formatDayMonth(event.nextSessionStartsAt!)}
            </span>
            <span className="font-display text-xl font-extrabold tracking-apertado">
              {event.title}
            </span>
          </Link>
          <Spark />
        </li>
      ))}
    </ul>
  );
  return (
    // Sangra até as bordas da tela também em monitores largos; o layout do site corta o excesso.
    <div className="mx-[calc(50%-50vw)] overflow-x-clip py-3">
      <nav
        aria-label="Próximas datas"
        className="letreiro -mx-4 flex -rotate-1 overflow-hidden bg-holofote py-3 text-tinta shadow-cordao"
      >
        <div className="letreiro-trilha flex" style={{ animationDuration: `${items.length * 5}s` }}>
          {strip(false)}
          {strip(true)}
        </div>
      </nav>
    </div>
  );
}
