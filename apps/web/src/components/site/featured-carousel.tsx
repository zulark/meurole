'use client';

import { categoryLabel, formatCents, formatTime } from '@meurole/brand';
import type { PublicEventSummaryDto } from '@meurole/contracts';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { BigDate } from '@/components/big-date';
import { buttonClasses } from '@/components/button-classes';
import { EventCover } from './event-cover';
import { BadgeSlot, Lanyard } from './lanyard';

const SWIPE_DISTANCE = 48;

// Destaques da semana: cada flier pendurado no cordão. A barra da aba ativa é o relógio do carrossel;
// quando a animação dela termina, passa para o próximo. Pausa no hover, no foco e no botão.
export function FeaturedCarousel({ events }: { events: PublicEventSummaryDto[] }) {
  const [active, setActive] = useState(0);
  const [hovering, setHovering] = useState(false);
  const [focused, setFocused] = useState(false);
  const [stopped, setStopped] = useState(false);
  const pointerStart = useRef<number | null>(null);
  const paused = hovering || focused || stopped;
  const total = events.length;
  const go = (index: number) => setActive((index + total) % total);

  if (total === 0) return null;

  return (
    <section
      aria-roledescription="carrossel"
      aria-label="Mais vendidos"
      className="flex flex-col gap-3"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <div
        className="relative touch-pan-y overflow-hidden rounded-cracha bg-cortina text-papel"
        onPointerDown={(event) => {
          pointerStart.current = event.clientX;
        }}
        onPointerUp={(event) => {
          if (pointerStart.current === null) return;
          const distance = event.clientX - pointerStart.current;
          pointerStart.current = null;
          if (Math.abs(distance) > SWIPE_DISTANCE) go(active + (distance < 0 ? 1 : -1));
        }}
      >
        <div
          className="flex transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: `translateX(-${active * 100}%)` }}
        >
          {events.map((event, index) => (
            <Slide
              key={event.id}
              event={event}
              position={index}
              total={total}
              active={index === active}
            />
          ))}
        </div>
      </div>

      <div className="flex items-stretch gap-2">
        <ol className="grid flex-1 grid-cols-5 gap-2">
          {events.map((event, index) => (
            <li key={event.id}>
              <button
                type="button"
                onClick={() => go(index)}
                aria-label={`${index + 1}º: ${event.title}`}
                aria-current={index === active ? 'true' : undefined}
                className={`group flex w-full flex-col gap-2 rounded-xl px-3 pt-2 pb-2.5 text-left transition-colors ${
                  index === active ? 'bg-cracha' : 'hover:bg-cracha/60'
                }`}
              >
                <span className="flex items-baseline gap-2">
                  <span
                    className={`font-display text-3xl leading-none font-extrabold tracking-apertado ${
                      index === active ? 'text-holofote' : 'numero-vazado'
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="hidden truncate text-sm font-semibold md:block">
                    {event.title}
                  </span>
                </span>
                <span className="h-1 overflow-hidden rounded-full bg-linha">
                  {index === active ? (
                    <span
                      key={active}
                      className="carrossel-progresso block h-full origin-left rounded-full bg-holofote"
                      style={{ animationPlayState: paused ? 'paused' : 'running' }}
                      onAnimationEnd={() => go(active + 1)}
                    />
                  ) : null}
                </span>
              </button>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={() => setStopped((value) => !value)}
          aria-label={stopped ? 'Retomar a troca automática' : 'Pausar a troca automática'}
          className="carrossel-pausa flex w-11 shrink-0 items-center justify-center rounded-xl border border-linha hover:border-grafite"
        >
          {stopped ? (
            <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden="true">
              <path d="M4 2.5v11l9-5.5z" />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden="true">
              <path d="M4 2h3v12H4zM9 2h3v12H9z" />
            </svg>
          )}
        </button>
      </div>
    </section>
  );
}

function Slide({
  event,
  position,
  total,
  active,
}: {
  event: PublicEventSummaryDto;
  position: number;
  total: number;
  active: boolean;
}) {
  const category = categoryLabel(event.category);
  return (
    <article
      aria-roledescription="slide"
      aria-label={`${position + 1} de ${total}`}
      inert={!active}
      data-active={active}
      className="destaque relative grid w-full shrink-0 items-center gap-6 px-6 pt-0 pb-8 sm:px-10 md:grid-cols-[1fr_auto] md:gap-10 md:py-0"
    >
      {/* Feixe de holofote vindo do alto, atrás do flier. */}
      <div
        className="pointer-events-none absolute inset-y-0 right-0 w-full bg-[linear-gradient(180deg,rgb(247_246_243/0.16),transparent_75%)] [clip-path:polygon(62%_0,80%_0,100%_100%,38%_100%)] md:w-2/3"
        aria-hidden="true"
      />

      <div className="relative order-2 flex flex-col items-start gap-4 md:order-1 md:py-12">
        <span className="flex items-center gap-3 font-mono text-xs font-semibold text-papel/70">
          <span className="rounded-md bg-holofote px-2 py-0.5 text-tinta">
            {position + 1}º mais vendido
          </span>
          {category}
        </span>
        <h2 className="font-display text-4xl leading-[0.95] font-extrabold tracking-apertado text-balance sm:text-5xl lg:text-6xl">
          {event.title}
        </h2>
        <div className="flex items-center gap-4">
          {event.nextSessionStartsAt ? (
            <span className="flex flex-col">
              <BigDate isoDate={event.nextSessionStartsAt} className="text-numero" />
              <span className="font-mono text-xs text-papel/70">
                {formatTime(event.nextSessionStartsAt)}
              </span>
            </span>
          ) : null}
          <span className="h-10 w-px bg-papel/20" aria-hidden="true" />
          <span className="flex flex-col text-sm">
            <span className="font-semibold">{event.venueName}</span>
            <span className="text-papel/70">
              {event.city}/{event.state}
            </span>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link href={`/evento/${event.slug}`} className={buttonClasses('primary')}>
            Ver ingressos
          </Link>
          <span className="text-sm text-papel/80">
            {event.soldOut
              ? 'Esgotado'
              : event.minPriceCents !== null
                ? `A partir de ${formatCents(event.minPriceCents)}`
                : null}
          </span>
        </div>
      </div>

      {/* Cordão descendo do topo, o clipe e o flier pendurado. */}
      <div className="relative order-1 flex flex-col items-center md:order-2">
        <Lanyard className="h-16 md:h-20" />
        <div className="pendurado relative -mt-1 aspect-[4/5] w-48 overflow-hidden rounded-cracha bg-areia shadow-[0_24px_48px_rgb(0_0_0/0.45)] sm:w-56 md:my-0 md:mb-10 md:w-64">
          <EventCover
            title={event.title}
            coverImageUrl={event.coverImageUrl}
            sizes="256px"
            priority={position === 0}
          />
          <BadgeSlot className="bg-cortina" />
        </div>
      </div>
    </article>
  );
}
