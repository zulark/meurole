import { categoryLabel, formatCents, formatTime } from '@meurole/brand';
import type { PublicEventSummaryDto } from '@meurole/contracts';
import Image from 'next/image';
import Link from 'next/link';
import { BigDate } from '@/components/big-date';
import { buttonClasses } from '@/components/button-classes';
import { EventCover } from '../event-cover';
import { BadgeSlot, Lanyard } from '../lanyard';
import { SlideCopy, SlideKicker, SlideStub, SlideTitle } from './slide-copy';
import { Grain, Halftone, LightBeams } from './textures';

const FLYER_SIZES =
  '(min-width: 1536px) 368px, (min-width: 1024px) 320px, (min-width: 768px) 272px, 100vw';

// Slide de evento com a arte inteira: o flier ampliado e desfocado vira o cenário; por cima, o flier
// nítido (no celular ocupa a largura toda; no desktop é a credencial pendurada no cordão).
export function EventSlide({
  event,
  rank,
  preload,
  nearby,
}: {
  event: PublicEventSummaryDto;
  rank: number;
  preload: boolean;
  nearby: boolean;
}) {
  const category = categoryLabel(event.category);
  const loading = preload ? undefined : nearby ? 'eager' : 'lazy';

  return (
    <>
      <div className="absolute inset-0 z-0 overflow-hidden bg-[#0d0d0f]">
        {event.coverImageUrl ? (
          <div className="hero-fundo absolute -inset-[12%]">
            <Image
              src={event.coverImageUrl}
              alt=""
              fill
              sizes="160px"
              loading={loading}
              draggable={false}
              className="object-cover blur-2xl brightness-[0.62] saturate-[1.35]"
            />
          </div>
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(90%_70%_at_75%_25%,#2f6457,#1f3d36_50%,#0c1a17)]" />
        )}
      </div>

      {/* Escurece onde o texto fica: embaixo no celular, à esquerda no desktop. */}
      <div
        className="pointer-events-none absolute inset-0 z-10 bg-[linear-gradient(180deg,rgb(13_13_15/0.5)_0%,transparent_12%)] md:bg-[linear-gradient(90deg,rgb(13_13_15/0.9)_0%,rgb(13_13_15/0.76)_40%,rgb(13_13_15/0.34)_66%,rgb(13_13_15/0.14)_84%,rgb(13_13_15/0.45)_100%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 z-10 hidden bg-[radial-gradient(120%_70%_at_50%_120%,rgb(13_13_15/0.7),transparent_60%)] md:block"
        aria-hidden="true"
      />
      <LightBeams className="inset-y-0 right-0 z-10 hidden w-[58%] md:block" />
      <Halftone
        className="bottom-0 left-0 z-10 hidden h-3/4 w-1/2 text-papel/[0.07] md:block"
        originX={0}
        originY={1}
        reach={0.8}
      />
      <Halftone
        className="top-0 right-0 z-10 hidden h-1/2 w-2/5 text-holofote/25 md:block"
        originX={1}
        originY={0}
        reach={0.6}
        maxRadius={2.6}
      />

      <div className="hero-pendurado absolute inset-x-0 top-0 z-[1] aspect-[4/5] md:inset-x-auto md:top-14 md:right-[9%] md:z-20 md:w-[17rem] md:rotate-[2.5deg] lg:right-[10%] lg:w-[20rem] 2xl:w-[23rem]">
        <Lanyard className="absolute bottom-[calc(100%-1.15rem)] left-1/2 hidden h-28 -translate-x-1/2 md:flex" />
        <TicketStub
          isoDate={event.nextSessionStartsAt}
          rank={rank}
          className="absolute bottom-12 -left-24 -z-10 hidden -rotate-[16deg] lg:flex"
        />
        <div className="relative h-full w-full overflow-hidden bg-areia md:rounded-cracha md:shadow-[0_30px_60px_-10px_rgb(0_0_0/0.7),0_0_0_1px_rgb(255_255_255/0.08)]">
          {event.coverImageUrl ? (
            <Image
              src={event.coverImageUrl}
              alt={`Flier de ${event.title}`}
              fill
              sizes={FLYER_SIZES}
              preload={preload}
              loading={loading}
              draggable={false}
              className="object-cover"
            />
          ) : (
            <EventCover title={event.title} coverImageUrl={null} sizes={FLYER_SIZES} />
          )}
          <div
            className="pointer-events-none absolute inset-0 hidden bg-[linear-gradient(115deg,transparent_35%,rgb(255_255_255/0.16)_47%,transparent_58%)] mix-blend-screen md:block"
            aria-hidden="true"
          />
          <BadgeSlot className="bg-camarim md:bg-[#0d0d0f]" />
        </div>
      </div>

      <Grain className="z-[25]" />

      <span
        className="pointer-events-none absolute top-1/2 right-4 z-40 hidden -translate-y-1/2 font-mono text-[0.625rem] tracking-[0.3em] text-papel/35 uppercase [writing-mode:vertical-rl] lg:block"
        aria-hidden="true"
      >
        Credencial Nº {String(rank).padStart(2, '0')} · {event.city}/{event.state} · Mais vendidos
      </span>

      <SlideCopy
        className="[text-shadow:0_1px_14px_rgb(0_0_0/0.45)]"
        stub={
          <SlideStub>
            <Link
              href={`/evento/${event.slug}`}
              className={`${buttonClasses('primary')} min-h-11 [text-shadow:none]`}
            >
              Ver ingressos
            </Link>
            {event.soldOut ? (
              <span className="rounded-md border border-papel/30 px-2 py-1 font-mono text-xs font-semibold">
                Esgotado
              </span>
            ) : event.minPriceCents !== null ? (
              <span className="flex flex-col leading-tight">
                <span className="font-mono text-[0.6875rem] text-papel/65">A partir de</span>
                <span className="font-semibold">{formatCents(event.minPriceCents)}</span>
              </span>
            ) : null}
          </SlideStub>
        }
      >
        {/* Véu escuro que nasce acima do texto no celular, para qualquer flier ficar legível. */}
        <div
          className="absolute inset-x-0 -top-28 bottom-0 -z-10 bg-[linear-gradient(0deg,rgb(13_13_15)_0%,rgb(13_13_15/0.985)_calc(100%-7rem),rgb(13_13_15/0)_100%)] backdrop-blur-lg [mask-image:linear-gradient(0deg,#000_calc(100%-8rem),transparent)] md:hidden"
          aria-hidden="true"
        />
        <SlideKicker>
          <span className="rounded-md bg-holofote px-2 py-0.5 text-tinta [text-shadow:none]">
            {rank}º mais vendido
          </span>
          {category ? <span className="text-papel/75">{category}</span> : null}
        </SlideKicker>
        <SlideTitle className="line-clamp-3 text-[2rem] md:text-5xl lg:text-6xl 2xl:text-7xl">
          {event.title}
        </SlideTitle>
        <div className="hero-entra flex items-center gap-4 [--ordem:2]">
          {event.nextSessionStartsAt ? (
            <span className="flex flex-col">
              <BigDate isoDate={event.nextSessionStartsAt} className="text-numero" />
              <span className="font-mono text-xs text-papel/70">
                {formatTime(event.nextSessionStartsAt)}
              </span>
            </span>
          ) : null}
          <span className="h-10 w-px shrink-0 bg-papel/25" aria-hidden="true" />
          <span className="flex min-w-0 flex-col text-sm">
            <span className="truncate font-semibold">{event.venueName}</span>
            <span className="text-papel/70">
              {event.city}/{event.state}
            </span>
          </span>
        </div>
      </SlideCopy>
    </>
  );
}

// Canhoto de entrada laranja escondido atrás do flier, só como detalhe da credencial.
function TicketStub({
  isoDate,
  rank,
  className = '',
}: {
  isoDate: string | null;
  rank: number;
  className?: string;
}) {
  return (
    <div
      className={`h-24 w-52 overflow-hidden rounded-xl bg-holofote text-tinta shadow-[0_18px_30px_rgb(0_0_0/0.45)] ${className}`}
      aria-hidden="true"
    >
      <div className="flex flex-1 flex-col justify-between p-3">
        <span className="font-mono text-[0.625rem] font-semibold tracking-[0.2em]">ENTRADA</span>
        <BigDate isoDate={isoDate} className="text-2xl [&>span]:text-tinta" />
        <span className="font-mono text-[0.625rem]">Nº {String(rank).padStart(4, '0')}</span>
      </div>
      <div className="w-14 border-l-2 border-dashed border-tinta/30 bg-[repeating-linear-gradient(90deg,var(--color-tinta)_0_2px,transparent_2px_4px,var(--color-tinta)_4px_5px,transparent_5px_8px)] bg-[length:100%_60%] bg-center bg-no-repeat opacity-80" />
    </div>
  );
}
