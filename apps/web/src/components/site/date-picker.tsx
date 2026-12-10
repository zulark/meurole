'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { eventsHref, type EventsFilter } from '@/lib/events-href';

const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

function keyOf(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function monthTitle(year: number, monthIndex: number): string {
  const label = new Date(Date.UTC(year, monthIndex, 15)).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

// Calendário em popover para escolher qualquer data futura; dias com evento ganham um ponto.
export function DatePicker({
  today,
  selectedDate,
  eventCounts,
  filter,
}: {
  today: string;
  selectedDate: string | null;
  eventCounts: Record<string, number>;
  filter: Omit<EventsFilter, 'data' | 'pagina'>;
}) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const initial = selectedDate ?? today;
  const [visible, setVisible] = useState({
    year: Number(initial.slice(0, 4)),
    monthIndex: Number(initial.slice(5, 7)) - 1,
  });

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const { year, monthIndex } = visible;
  const firstWeekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const isCurrentMonth = keyOf(year, monthIndex, 1) <= today.slice(0, 8) + '01';
  const shiftMonth = (delta: number) => {
    const date = new Date(Date.UTC(year, monthIndex + delta, 1));
    setVisible({ year: date.getUTCFullYear(), monthIndex: date.getUTCMonth() });
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`flex h-20 w-16 flex-col items-center justify-center gap-1 rounded-2xl border px-1 text-center text-[11px] leading-tight font-bold transition-colors sm:w-20 sm:text-xs ${
          open ? 'border-grafite bg-areia' : 'border-linha bg-cracha hover:border-grafite'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className="size-6 fill-none stroke-current"
          strokeWidth={2}
          aria-hidden="true"
        >
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M3 10h18M8 3v4M16 3v4" />
        </svg>
        Escolher data
      </button>
      {open ? (
        <>
          {/* No celular o calendário abre como folha na base da tela, com dias maiores. */}
          <div
            className="fixed inset-0 z-40 bg-tinta/50 sm:hidden"
            aria-hidden="true"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-label="Escolher data"
            className="fixed inset-x-0 bottom-0 z-50 rounded-t-cracha border-t border-linha bg-cracha px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-cordao sm:absolute sm:inset-x-auto sm:top-full sm:bottom-auto sm:left-0 sm:z-40 sm:mt-2 sm:w-72 sm:rounded-cracha sm:border sm:p-4"
          >
            <span
              className="mx-auto mb-3 block h-1 w-10 rounded-full bg-linha sm:hidden"
              aria-hidden="true"
            />
            <div className="mb-3 flex items-center justify-between">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                disabled={isCurrentMonth}
                aria-label="Mês anterior"
                className="flex size-11 items-center justify-center rounded-lg text-xl hover:bg-areia disabled:opacity-30 sm:size-8 sm:text-base"
              >
                ‹
              </button>
              <span className="font-display font-extrabold tracking-apertado">
                {monthTitle(year, monthIndex)}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Próximo mês"
                className="flex size-11 items-center justify-center rounded-lg text-xl hover:bg-areia sm:size-8 sm:text-base"
              >
                ›
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-xs">
              {WEEKDAYS.map((weekday, index) => (
                <span key={index} className="py-1 font-semibold text-nevoa">
                  {weekday}
                </span>
              ))}
              {Array.from({ length: firstWeekday }, (_, index) => (
                <span key={`blank-${index}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, index) => {
                const day = index + 1;
                const key = keyOf(year, monthIndex, day);
                const isPast = key < today;
                const isSelected = key === selectedDate;
                const count = eventCounts[key] ?? 0;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={isPast}
                    onClick={() => {
                      setOpen(false);
                      router.push(eventsHref({ ...filter, data: key }));
                    }}
                    aria-label={`${day}${count > 0 ? `, ${count} evento(s)` : ''}`}
                    aria-pressed={isSelected}
                    className={`relative flex aspect-square max-h-12 items-center justify-center justify-self-center rounded-lg text-base font-semibold transition-colors disabled:text-nevoa/40 w-full sm:max-h-none sm:text-sm ${
                      isSelected
                        ? 'bg-holofote text-tinta'
                        : key === today
                          ? 'border border-grafite hover:bg-areia'
                          : 'hover:bg-areia'
                    }`}
                  >
                    {day}
                    {count > 0 && !isSelected ? (
                      <span
                        className="absolute bottom-1 size-1 rounded-full bg-holofote-escuro"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
