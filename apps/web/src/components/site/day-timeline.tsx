import type { CatalogDayDto } from '@meurole/contracts';
import Link from 'next/link';
import { dayNumber, localDateKey, monthShort, nextDays, weekdayShort } from '@/lib/calendar';
import type { EventsFilter } from '@/lib/events-href';
import { DatePicker } from './date-picker';

// Linha do tempo dos próximos dias: cada dia mostra quantos eventos tem e leva à lista daquele dia.
export function DayTimeline({
  days,
  selectedDate,
  hrefFor,
  allHref,
  filter = {},
  length = 30,
}: {
  days: CatalogDayDto[];
  selectedDate: string | null;
  hrefFor: (date: string) => string;
  allHref: string;
  filter?: Omit<EventsFilter, 'data' | 'pagina'>;
  length?: number;
}) {
  const counts = new Map(days.map((day) => [day.date, day.eventCount]));
  const upcoming = nextDays(length);
  // Data escolhida no calendário fora da janela aparece no começo da linha.
  const dates =
    selectedDate && !upcoming.includes(selectedDate) ? [selectedDate, ...upcoming] : upcoming;
  return (
    <div className="-mx-4 flex items-start gap-2 pl-4 sm:-mx-6 sm:pl-6">
      <DatePicker
        today={localDateKey(new Date())}
        selectedDate={selectedDate}
        eventCounts={Object.fromEntries(counts)}
        filter={filter}
      />
      <nav
        aria-label="Datas"
        className="min-w-0 flex-1 snap-x overflow-x-auto overscroll-x-contain pr-4 pb-2 sm:pr-8"
      >
        <ol className="flex w-max gap-2">
          <li className="snap-start">
            <Link
              href={allHref}
              aria-current={selectedDate === null ? 'page' : undefined}
              className={`flex h-20 w-16 flex-col items-center justify-center rounded-2xl border px-1 text-center text-xs font-bold transition-colors sm:w-20 sm:text-sm ${
                selectedDate === null
                  ? 'border-grafite bg-grafite text-camarim'
                  : 'border-linha bg-cracha hover:border-grafite'
              }`}
            >
              Todas as datas
            </Link>
          </li>

          {dates.map((date, index) => {
            const count = counts.get(date) ?? 0;
            const isSelected = date === selectedDate;
            const showMonth = index === 0 || dayNumber(date) === '01';
            return (
              <li key={date} className="snap-start">
                <Link
                  href={hrefFor(date)}
                  aria-current={isSelected ? 'page' : undefined}
                  aria-label={`${weekdayShort(date)} ${dayNumber(date)} de ${monthShort(date)}: ${count} evento(s)`}
                  className={`relative flex h-20 w-16 flex-col items-center justify-center rounded-2xl border transition-colors ${
                    isSelected
                      ? 'border-holofote bg-holofote text-tinta'
                      : count > 0
                        ? 'border-linha bg-cracha hover:border-grafite'
                        : 'border-transparent bg-transparent text-nevoa/60 hover:text-grafite'
                  }`}
                >
                  <span className="text-[11px] font-semibold uppercase">{weekdayShort(date)}</span>
                  <span className="font-display text-2xl leading-none font-extrabold tracking-apertado">
                    {dayNumber(date)}
                  </span>
                  <span className="font-mono text-[10px] uppercase">
                    {showMonth ? monthShort(date) : count > 0 ? `${count} ev.` : ' '}
                  </span>
                  {count > 0 && !isSelected ? (
                    <span
                      className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-holofote"
                      aria-hidden="true"
                    />
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
}
