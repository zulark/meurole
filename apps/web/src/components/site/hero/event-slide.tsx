import { categoryLabel, formatCents, formatTime } from '@meurole/brand';
import type { PublicEventSummaryDto } from '@meurole/contracts';
import Image, { getImageProps } from 'next/image';
import Link from 'next/link';
import { BigDate } from '@/components/big-date';
import { buttonClasses } from '@/components/button-classes';
import { EventCover } from '../event-cover';
import { BadgeSlot, Lanyard } from '../lanyard';
import { SlideCopy, SlideKicker, SlideStub, SlideTitle } from './slide-copy';
import { Grain, Halftone, LightBeams } from './textures';

// O banner ocupa a largura do conteúdo do site (largura-site); o flier, a tela do celular.
const BANNER_SIZES = '(min-width: 1646px) 70vw, (min-width: 1152px) 72rem, 100vw';
const FLYER_SIZES = '(min-width: 768px) 320px, 100vw';
const DESKTOP_MEDIA = '(min-width: 768px)';
const MOBILE_MEDIA = '(max-width: 767.98px)';
const EMPTY_IMAGE =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

type Loading = 'eager' | 'lazy';

// Slide de evento. Com banner, a arte é o slide inteiro no desktop, com a faixa de compra só na área
// que o banner deixa livre de texto (o rodapé). No celular o flier aparece inteiro e a faixa fica embaixo
// dele, como o canhoto do ingresso. Sem banner, o desktop monta a cena com o flier pendurado no cordão.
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
  const href = `/evento/${event.slug}`;
  const loading: Loading = preload || nearby ? 'eager' : 'lazy';

  return (
    <>
      {event.bannerImageUrl ? (
        <BannerArt
          title={event.title}
          bannerImageUrl={event.bannerImageUrl}
          coverImageUrl={event.coverImageUrl}
          preload={preload}
          loading={loading}
        />
      ) : (
        <ComposedArt event={event} rank={rank} preload={preload} loading={loading} />
      )}

      {/* O slide todo leva ao evento; o botão continua sendo o link para teclado e leitor de tela. */}
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden="true"
        draggable={false}
        className="absolute inset-0 z-30"
      />

      <MobileTicketBar event={event} rank={rank} href={href} />
      {event.bannerImageUrl ? <DesktopTicketBar event={event} rank={rank} href={href} /> : null}
    </>
  );
}

// <picture>: o navegador baixa só a arte da tela atual (banner a partir do md, flier abaixo).
function BannerArt({
  title,
  bannerImageUrl,
  coverImageUrl,
  preload,
  loading,
}: {
  title: string;
  bannerImageUrl: string;
  coverImageUrl: string | null;
  preload: boolean;
  loading: Loading;
}) {
  const banner = getImageProps({
    src: bannerImageUrl,
    alt: title,
    fill: true,
    sizes: BANNER_SIZES,
  }).props;
  const flyer = coverImageUrl
    ? getImageProps({ src: coverImageUrl, alt: title, fill: true, sizes: FLYER_SIZES }).props
    : null;

  return (
    <div className="absolute inset-x-0 top-0 bottom-[var(--altura-canhoto-evento)] z-0 bg-[#0d0d0f] md:bottom-0">
      {preload ? (
        <>
          <link
            rel="preload"
            as="image"
            imageSrcSet={banner.srcSet}
            imageSizes={BANNER_SIZES}
            media={DESKTOP_MEDIA}
            fetchPriority="high"
          />
          {flyer ? (
            <link
              rel="preload"
              as="image"
              imageSrcSet={flyer.srcSet}
              imageSizes={FLYER_SIZES}
              media={MOBILE_MEDIA}
              fetchPriority="high"
            />
          ) : null}
        </>
      ) : null}
      <picture>
        <source media={DESKTOP_MEDIA} srcSet={banner.srcSet} sizes={BANNER_SIZES} />
        {/* Sem flier, o celular não baixa nada: fica o cartaz desenhado por cima. */}
        <img
          {...(flyer ?? { src: EMPTY_IMAGE })}
          alt={title}
          loading={loading}
          fetchPriority={preload ? 'high' : undefined}
          draggable={false}
          className="absolute inset-0 size-full object-cover"
        />
      </picture>
      {flyer ? null : (
        <div className="md:hidden">
          <EventCover title={title} coverImageUrl={null} sizes={FLYER_SIZES} />
        </div>
      )}
    </div>
  );
}

// Sem banner: no celular o flier aparece inteiro acima do canhoto; no desktop ele vira a credencial pendurada no cordão,
// sobre o próprio flier desfocado, com o texto à esquerda.
function ComposedArt({
  event,
  rank,
  preload,
  loading,
}: {
  event: PublicEventSummaryDto;
  rank: number;
  preload: boolean;
  loading: Loading;
}) {
  const category = categoryLabel(event.category);

  return (
    <>
      <div className="absolute inset-0 z-0 hidden overflow-hidden bg-[#0d0d0f] md:block">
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

      <div className="pointer-events-none absolute inset-0 z-10 hidden md:block" aria-hidden="true">
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(13_13_15/0.9)_0%,rgb(13_13_15/0.76)_40%,rgb(13_13_15/0.34)_66%,rgb(13_13_15/0.14)_84%,rgb(13_13_15/0.45)_100%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(120%_70%_at_50%_120%,rgb(13_13_15/0.7),transparent_60%)]" />
        <LightBeams className="inset-y-0 right-0 w-[58%]" />
        <Halftone
          className="bottom-0 left-0 h-3/4 w-1/2 text-papel/[0.07]"
          originX={0}
          originY={1}
          reach={0.8}
        />
        <Halftone
          className="top-0 right-0 h-1/2 w-2/5 text-holofote/25"
          originX={1}
          originY={0}
          reach={0.6}
          maxRadius={2.6}
        />
      </div>

      <div className="hero-pendurado absolute inset-x-0 top-0 bottom-[var(--altura-canhoto-evento)] z-[1] md:inset-auto md:top-[14%] md:right-[9%] md:z-20 md:aspect-[4/5] md:h-[76%] md:rotate-[2.5deg] lg:right-[10%]">
        <Lanyard className="absolute bottom-[calc(100%-1.15rem)] left-1/2 hidden h-28 -translate-x-1/2 md:flex" />
        <TicketStub
          isoDate={event.nextSessionStartsAt}
          rank={rank}
          className="absolute bottom-[14%] -left-[38%] -z-10 hidden -rotate-[16deg] lg:flex"
        />
        <div className="relative h-full w-full overflow-hidden bg-areia md:rounded-cracha md:shadow-[0_30px_60px_-10px_rgb(0_0_0/0.7),0_0_0_1px_rgb(255_255_255/0.08)]">
          {event.coverImageUrl ? (
            <Image
              src={event.coverImageUrl}
              alt={`Flier de ${event.title}`}
              fill
              sizes={FLYER_SIZES}
              preload={preload}
              loading={preload ? undefined : loading}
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
          <BadgeSlot className="hidden bg-[#0d0d0f] md:block" />
        </div>
      </div>

      <Grain className="z-[25] hidden md:block" />

      <span
        className="pointer-events-none absolute top-1/2 right-4 z-40 hidden -translate-y-1/2 font-mono text-[0.625rem] tracking-[0.3em] text-papel/35 uppercase [writing-mode:vertical-rl] xl:block"
        aria-hidden="true"
      >
        Credencial Nº {String(rank).padStart(2, '0')} · {event.city}/{event.state}
      </span>

      <SlideCopy
        desktopOnly
        className="pointer-events-none [text-shadow:0_1px_14px_rgb(0_0_0/0.45)]"
        stub={
          <SlideStub>
            <Link
              href={`/evento/${event.slug}`}
              className={`${buttonClasses('primary')} pointer-events-auto min-h-11 [text-shadow:none]`}
            >
              Ver ingressos
            </Link>
            <Price event={event} />
          </SlideStub>
        }
      >
        <SlideKicker>
          <RankChip rank={rank} />
          {category ? <span className="text-papel/75">{category}</span> : null}
        </SlideKicker>
        <SlideTitle className="line-clamp-2 md:text-[clamp(2rem,4.4cqw,4.25rem)]">
          {event.title}
        </SlideTitle>
        <div className="hero-entra flex items-center gap-4 [--ordem:2]">
          <SessionDate isoDate={event.nextSessionStartsAt} />
          <span className="h-10 w-px shrink-0 bg-papel/25" aria-hidden="true" />
          <Venue event={event} />
        </div>
      </SlideCopy>
    </>
  );
}

// Canhoto embaixo do flier no celular: nada por cima da arte, que tem texto em cima e embaixo.
function MobileTicketBar({
  event,
  rank,
  href,
}: {
  event: PublicEventSummaryDto;
  rank: number;
  href: string;
}) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-40 flex h-[var(--altura-canhoto-evento)] flex-col justify-center gap-2 border-t-2 border-dashed border-papel/20 bg-[#0d0d0f] px-4 text-papel md:hidden">
      <div className="hero-entra flex min-w-0 items-center gap-2.5 [--ordem:0]">
        <RankChip rank={rank} />
        <span className="min-w-0 truncate font-mono text-[0.6875rem] text-papel/70">
          {event.venueName} · {event.city}/{event.state}
        </span>
      </div>
      <div className="hero-entra flex items-center gap-3 [--ordem:1]">
        <SessionDate isoDate={event.nextSessionStartsAt} compact />
        <span className="min-w-0 flex-1">
          <Price event={event} />
        </span>
        <Link
          href={href}
          className={`${buttonClasses('primary')} pointer-events-auto shrink-0 px-3.5`}
        >
          Ver ingressos
        </Link>
      </div>
    </div>
  );
}

// Faixa de compra sobre o banner, dentro da área livre de texto (o rodapé e o canto direito).
function DesktopTicketBar({
  event,
  rank,
  href,
}: {
  event: PublicEventSummaryDto;
  rank: number;
  href: string;
}) {
  return (
    <div className="pointer-events-none absolute inset-0 z-40 hidden flex-col justify-end text-papel [text-shadow:0_1px_12px_rgb(0_0_0/0.55)] md:flex">
      <div
        className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgb(10_10_12/0.86)_0%,rgb(10_10_12/0.55)_14%,rgb(10_10_12/0.12)_24%,transparent_30%)]"
        aria-hidden="true"
      />
      <div className="flex items-center justify-between gap-6 px-6 pb-4 lg:px-9 lg:pb-6 2xl:px-11 2xl:pb-8">
        <div className="hero-entra flex min-w-0 items-center gap-4 [--ordem:0] lg:gap-5">
          <RankChip rank={rank} />
          <SessionDate isoDate={event.nextSessionStartsAt} />
        </div>
        <div className="hero-entra flex shrink-0 items-center gap-4 [--ordem:1] lg:gap-5">
          <Price event={event} />
          <Link
            href={href}
            className={`${buttonClasses('primary')} pointer-events-auto [text-shadow:none] lg:px-5`}
          >
            Ver ingressos
          </Link>
        </div>
      </div>
    </div>
  );
}

function RankChip({ rank }: { rank: number }) {
  return (
    <span className="shrink-0 rounded-md bg-holofote px-2 py-0.5 font-mono text-xs font-semibold whitespace-nowrap text-tinta [text-shadow:none]">
      {rank}º mais vendido
    </span>
  );
}

function SessionDate({ isoDate, compact = false }: { isoDate: string | null; compact?: boolean }) {
  if (!isoDate) return null;
  return (
    <span className="flex shrink-0 flex-col">
      <BigDate
        isoDate={isoDate}
        className={
          compact ? 'text-[1.625rem] leading-none' : 'text-[1.75rem] leading-none lg:text-numero'
        }
      />
      <span className="mt-0.5 font-mono text-xs text-papel/75">{formatTime(isoDate)}</span>
    </span>
  );
}

function Venue({ event }: { event: PublicEventSummaryDto }) {
  return (
    <span className="flex min-w-0 flex-col text-sm">
      <span className="truncate font-semibold">{event.venueName}</span>
      <span className="truncate text-papel/70">
        {event.city}/{event.state}
      </span>
    </span>
  );
}

function Price({ event }: { event: PublicEventSummaryDto }) {
  if (event.soldOut)
    return (
      <span className="rounded-md border border-papel/40 px-2 py-1 font-mono text-xs font-semibold">
        Esgotado
      </span>
    );
  if (event.minPriceCents === null) return null;
  return (
    <span className="flex min-w-0 flex-col leading-tight whitespace-nowrap">
      <span className="font-mono text-[0.6875rem] text-papel/70">A partir de</span>
      <span className="font-semibold">{formatCents(event.minPriceCents)}</span>
    </span>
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
