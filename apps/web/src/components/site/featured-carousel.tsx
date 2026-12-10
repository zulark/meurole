'use client';

import type { PublicEventSummaryDto } from '@meurole/contracts';
import { useEffect, useRef, useState } from 'react';
import { ClubSlide } from './hero/club-slide';
import { EventSlide } from './hero/event-slide';
import { ProducersSlide } from './hero/producers-slide';
import { SecureTicketSlide } from './hero/secure-ticket-slide';
import {
  ClubThumbnail,
  EventThumbnail,
  ProducersThumbnail,
  SecureTicketThumbnail,
} from './hero/tab-thumbnails';

const SWIPE_DISTANCE = 48;
const DRAG_START_DISTANCE = 8;

type PromoKind = 'club' | 'secure' | 'producers';

type HeroSlide =
  | { kind: 'event'; key: string; event: PublicEventSummaryDto; rank: number }
  | { kind: PromoKind; key: string };

const promoTabs: Record<PromoKind, { kicker: string; title: string; label: string }> = {
  club: { kicker: 'Clube', title: 'Clube Rolezeiro', label: 'Clube Rolezeiro, em breve' },
  secure: { kicker: 'Aviso', title: 'Ingresso seguro', label: 'Aviso: ingresso seguro' },
  producers: {
    kicker: 'Para produtoras',
    title: 'Vender ingressos',
    label: 'Para produtoras: vender ingressos',
  },
};

// Os mais vendidos com os anúncios intercalados: o clube depois do 2º, o aviso depois do 4º e as
// produtoras no fim.
function buildLineup(events: PublicEventSummaryDto[]): HeroSlide[] {
  const slides: HeroSlide[] = [];
  events.forEach((event, index) => {
    slides.push({ kind: 'event', key: event.id, event, rank: index + 1 });
    if (index === 1) slides.push({ kind: 'club', key: 'club' });
    if (index === 3) slides.push({ kind: 'secure', key: 'secure' });
  });
  if (events.length < 2) slides.push({ kind: 'club', key: 'club' });
  if (events.length < 4) slides.push({ kind: 'secure', key: 'secure' });
  slides.push({ kind: 'producers', key: 'producers' });
  return slides;
}

function tabText(slide: HeroSlide) {
  if (slide.kind === 'event')
    return {
      kicker: `${slide.rank}º mais vendido`,
      title: slide.event.title,
      label: `${slide.rank}º mais vendido: ${slide.event.title}`,
    };
  return promoTabs[slide.kind];
}

// Destaques da home: cada slide é uma arte inteira. A barra da aba ativa é o relógio do carrossel;
// quando a animação dela termina, passa para o próximo. Pausa no hover, no foco e no botão; arrasta
// com o dedo (ou o mouse) e as setas do teclado andam pelas abas.
export function FeaturedCarousel({ events }: { events: PublicEventSummaryDto[] }) {
  const slides = buildLineup(events);
  const total = slides.length;
  const [active, setActive] = useState(0);
  const [hovering, setHovering] = useState(false);
  const [focused, setFocused] = useState(false);
  const [stopped, setStopped] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLOListElement>(null);
  const drag = useRef<{ x: number; y: number; pointerId: number; dragging: boolean } | null>(null);
  const suppressClick = useRef(false);
  const paused = hovering || focused || stopped;
  const go = (index: number) => setActive((index + total) % total);

  // Mantém a aba ativa visível quando a fileira rola (celular).
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip || strip.scrollWidth <= strip.clientWidth) return;
    const tab = strip.children[active] as HTMLElement | undefined;
    if (!tab) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    strip.scrollTo({
      left: tab.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2,
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
  }, [active]);

  const resetTrack = () => {
    const track = trackRef.current;
    if (!track) return;
    track.style.transition = '';
    track.style.transform = `translateX(-${active * 100}%)`;
  };

  const finishDrag = (clientX: number, commit: boolean) => {
    const state = drag.current;
    drag.current = null;
    if (!state?.dragging) return;
    const distance = clientX - state.x;
    suppressClick.current = true;
    resetTrack();
    if (commit && Math.abs(distance) > SWIPE_DISTANCE) go(active + (distance < 0 ? 1 : -1));
  };

  const focusTab = (index: number) => {
    const next = (index + total) % total;
    go(next);
    stripRef.current?.querySelectorAll('button')[next]?.focus();
  };

  return (
    <section
      aria-roledescription="carrossel"
      aria-label="Destaques"
      className="flex flex-col gap-3"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <div
        className="relative w-full touch-pan-y overflow-hidden rounded-cracha select-none md:aspect-[8/3]"
        aria-live={stopped || focused ? 'polite' : 'off'}
        onPointerDown={(event) => {
          if (event.pointerType === 'mouse' && event.button !== 0) return;
          suppressClick.current = false;
          drag.current = {
            x: event.clientX,
            y: event.clientY,
            pointerId: event.pointerId,
            dragging: false,
          };
        }}
        onPointerMove={(event) => {
          const state = drag.current;
          const track = trackRef.current;
          if (!state || !track || state.pointerId !== event.pointerId) return;
          let distance = event.clientX - state.x;
          if (!state.dragging) {
            if (Math.abs(distance) < DRAG_START_DISTANCE) return;
            if (Math.abs(distance) < Math.abs(event.clientY - state.y)) {
              drag.current = null;
              return;
            }
            state.dragging = true;
            event.currentTarget.setPointerCapture(event.pointerId);
          }
          // Nas pontas o arrasto fica "pesado"; ao soltar, dá a volta.
          if ((active === 0 && distance > 0) || (active === total - 1 && distance < 0))
            distance *= 0.35;
          track.style.transition = 'none';
          track.style.transform = `translateX(calc(-${active * 100}% + ${distance}px))`;
        }}
        onPointerUp={(event) => finishDrag(event.clientX, true)}
        onPointerCancel={(event) => finishDrag(event.clientX, false)}
        onClickCapture={(event) => {
          if (!suppressClick.current) return;
          suppressClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
        onDragStart={(event) => event.preventDefault()}
      >
        {/* No celular a altura vem da arte: o flier 4:5 inteiro e o canhoto embaixo dele. */}
        <div className="invisible md:hidden" aria-hidden="true">
          <div className="aspect-[4/5]" />
          <div className="h-[var(--altura-canhoto-evento)]" />
        </div>
        <div
          ref={trackRef}
          className="absolute inset-0 flex transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: `translateX(-${active * 100}%)` }}
        >
          {slides.map((slide, index) => {
            const isActive = index === active;
            const distance = Math.min(Math.abs(index - active), total - Math.abs(index - active));
            return (
              <article
                key={slide.key}
                aria-roledescription="slide"
                aria-label={`${index + 1} de ${total}: ${tabText(slide).title}`}
                inert={!isActive}
                data-active={isActive}
                className={`hero-slide hero-picote @container relative h-full w-full shrink-0 overflow-hidden text-papel ${
                  slide.kind === 'event' ? 'hero-picote-evento' : ''
                }`}
              >
                {slide.kind === 'event' ? (
                  <EventSlide
                    event={slide.event}
                    rank={slide.rank}
                    preload={index === 0}
                    nearby={distance <= 1}
                  />
                ) : slide.kind === 'club' ? (
                  <ClubSlide />
                ) : slide.kind === 'secure' ? (
                  <SecureTicketSlide />
                ) : (
                  <ProducersSlide />
                )}
              </article>
            );
          })}
        </div>
      </div>

      <div className="flex items-start gap-2">
        <ol
          ref={stripRef}
          className="relative -my-1 flex min-w-0 flex-1 snap-x gap-1.5 overflow-x-auto py-1 [scrollbar-width:none] md:gap-2 md:overflow-visible [&::-webkit-scrollbar]:hidden"
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight') focusTab(active + 1);
            else if (event.key === 'ArrowLeft') focusTab(active - 1);
            else return;
            event.preventDefault();
          }}
        >
          {slides.map((slide, index) => {
            const isActive = index === active;
            const text = tabText(slide);
            return (
              <li
                key={slide.key}
                className={`shrink-0 snap-start transition-[flex-grow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] md:min-w-0 ${
                  isActive ? 'md:flex-[3.2]' : 'md:flex-1'
                }`}
              >
                <button
                  type="button"
                  onClick={() => go(index)}
                  aria-label={text.label}
                  aria-current={isActive ? 'true' : undefined}
                  title={text.label}
                  tabIndex={isActive ? 0 : -1}
                  className={`flex w-[3.25rem] flex-col gap-1.5 rounded-xl p-1 text-left transition-colors md:w-full md:gap-2 md:p-1.5 ${
                    isActive ? 'bg-cracha ring-1 ring-linha' : 'hover:bg-cracha/70'
                  }`}
                >
                  <span
                    className={`flex min-w-0 items-center gap-2.5 ${isActive ? '' : 'md:justify-center'}`}
                  >
                    <span
                      className={`size-11 shrink-0 overflow-hidden rounded-lg transition-opacity ${
                        isActive ? '' : 'opacity-75'
                      }`}
                    >
                      {slide.kind === 'event' ? (
                        <EventThumbnail
                          coverImageUrl={slide.event.coverImageUrl ?? slide.event.bannerImageUrl}
                          rank={slide.rank}
                        />
                      ) : slide.kind === 'club' ? (
                        <ClubThumbnail />
                      ) : slide.kind === 'secure' ? (
                        <SecureTicketThumbnail />
                      ) : (
                        <ProducersThumbnail />
                      )}
                    </span>
                    {isActive ? (
                      <span className="hidden min-w-0 flex-col md:flex">
                        <span className="truncate font-mono text-[0.6875rem] text-holofote-escuro">
                          {text.kicker}
                        </span>
                        <span className="truncate text-sm font-semibold">{text.title}</span>
                      </span>
                    ) : null}
                  </span>
                  <span className="h-[3px] overflow-hidden rounded-full bg-linha">
                    {isActive ? (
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
            );
          })}
        </ol>
        <button
          type="button"
          onClick={() => setStopped((value) => !value)}
          aria-label={stopped ? 'Retomar a troca automática' : 'Pausar a troca automática'}
          className="carrossel-pausa flex h-[3.75rem] w-11 shrink-0 items-center justify-center rounded-xl border border-linha hover:border-grafite md:h-[4.25rem]"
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
