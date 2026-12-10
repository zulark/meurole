import {
  categoryLabel,
  formatCents,
  formatPercentFromBasisPoints,
  formatSessionDate,
  legalContact,
} from '@meurole/brand';
import type { PublicEventDetailDto } from '@meurole/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { BigDate } from '@/components/big-date';
import { EventGrid } from '@/components/site/event-card';
import { EventCover } from '@/components/site/event-cover';
import { FavoriteButton } from '@/components/site/favorite-button';
import { SectionHeading } from '@/components/site/section-heading';
import { getPublicApi, request, requestOrNull } from '@/lib/api';
import { getFavoriteIds } from '@/lib/favorites';
import { getSessionUser } from '@/lib/session';
import { ShareButton } from './share-button';
import { TicketSelector } from './ticket-selector';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function loadEvent(eventId: string) {
  if (!UUID_PATTERN.test(eventId)) return null;
  const api = await getPublicApi();
  return requestOrNull(api.GET('/v1/catalog/events/{eventId}', { params: { path: { eventId } } }));
}

export async function generateMetadata({
  params,
}: PageProps<'/evento/[eventId]'>): Promise<Metadata> {
  const event = await loadEvent((await params).eventId);
  if (!event) return { title: 'Evento não encontrado' };
  const when = event.nextSessionStartsAt
    ? ` · ${formatSessionDate(event.nextSessionStartsAt, event.timezone)}`
    : '';
  return {
    title: event.title,
    description: `${event.venueName}, ${event.city}/${event.state}${when}`,
    openGraph: event.coverImageUrl ? { images: [event.coverImageUrl] } : undefined,
  };
}

export default function EventPage({ params }: PageProps<'/evento/[eventId]'>) {
  return (
    <Suspense fallback={<EventSkeleton />}>
      <EventDetail params={params} />
    </Suspense>
  );
}

async function EventDetail({ params }: Pick<PageProps<'/evento/[eventId]'>, 'params'>) {
  const event = await loadEvent((await params).eventId);
  if (!event) notFound();

  const publicApi = await getPublicApi();
  const [user, favoriteIds, related] = await Promise.all([
    getSessionUser(),
    getFavoriteIds(),
    request(
      publicApi.GET('/v1/catalog/events', {
        params: { query: { city: event.city, state: event.state, sort: 'popular', pageSize: 5 } },
      }),
    ),
  ]);
  const signedIn = Boolean(user);
  const category = categoryLabel(event.category);
  const relatedEvents = related.items.filter((item) => item.id !== event.id).slice(0, 4);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    [event.venueName, event.venueAddress, `${event.city} ${event.state}`]
      .filter(Boolean)
      .join(', '),
  )}`;

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-14 px-5 py-8 sm:px-8 sm:py-12">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,26rem)_1fr] lg:gap-12">
        <div className="relative aspect-[4/5] overflow-hidden rounded-cracha bg-areia shadow-cordao lg:sticky lg:top-24 lg:self-start">
          <EventCover
            title={event.title}
            coverImageUrl={event.coverImageUrl}
            sizes="(min-width: 1024px) 416px, 100vw"
            priority
          />
        </div>

        <div className="flex flex-col gap-8">
          <header className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <AvailabilityTag event={event} />
              {category ? (
                <span className="font-mono text-xs font-semibold text-holofote-escuro uppercase">
                  {category}
                </span>
              ) : null}
            </div>
            <h1 className="font-display text-4xl leading-none font-extrabold tracking-apertado sm:text-titulo">
              {event.title}
            </h1>
            <p className="text-nevoa">Produzido por {event.organizationName}</p>
            <div className="flex flex-wrap gap-2">
              <FavoriteButton
                eventId={event.id}
                saved={favoriteIds.has(event.id)}
                signedIn={signedIn}
                variant="inline"
              />
              <ShareButton title={event.title} />
            </div>
          </header>

          <dl className="grid gap-4 rounded-cracha border border-linha bg-cracha p-5 sm:grid-cols-2">
            <div className="flex items-center gap-4">
              <BigDate isoDate={event.nextSessionStartsAt} className="text-numero" />
              <div>
                <dt className="text-xs font-semibold text-nevoa uppercase">Quando</dt>
                <dd className="font-semibold">
                  {event.nextSessionStartsAt
                    ? formatSessionDate(event.nextSessionStartsAt, event.timezone)
                    : 'Sem data futura'}
                </dd>
                {event.sessions.length > 1 ? (
                  <dd className="text-sm text-nevoa">{event.sessions.length} datas</dd>
                ) : null}
              </div>
            </div>
            <div>
              <dt className="text-xs font-semibold text-nevoa uppercase">Onde</dt>
              <dd className="font-semibold">{event.venueName}</dd>
              <dd className="text-sm text-nevoa">
                {[event.venueAddress, `${event.city}/${event.state}`].filter(Boolean).join(' · ')}
              </dd>
              <dd>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-bold text-holofote-escuro hover:underline"
                >
                  Abrir no mapa
                </a>
              </dd>
            </div>
          </dl>

          <section className="flex flex-col gap-4" aria-labelledby="ingressos">
            <h2 id="ingressos" className="font-display text-3xl font-extrabold tracking-apertado">
              Ingressos
            </h2>
            <TicketSelector event={event} signedIn={signedIn} />
          </section>

          {event.description ? (
            <section className="flex flex-col gap-3" aria-labelledby="sobre">
              <h2 id="sobre" className="font-display text-3xl font-extrabold tracking-apertado">
                Sobre o evento
              </h2>
              <p className="whitespace-pre-line text-grafite-suave">{event.description}</p>
            </section>
          ) : null}

          <section className="flex flex-col gap-4" aria-labelledby="antes-de-ir">
            <h2 id="antes-de-ir" className="font-display text-3xl font-extrabold tracking-apertado">
              Antes de ir
            </h2>
            <dl className="grid gap-3 sm:grid-cols-2">
              {policiesOf(event).map((policy) => (
                <div key={policy.title} className="rounded-2xl bg-areia p-4">
                  <dt className="font-semibold">{policy.title}</dt>
                  {policy.lines.map((line) => (
                    <dd key={line} className="mt-1 text-sm text-grafite-suave">
                      {line}
                    </dd>
                  ))}
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>

      {relatedEvents.length > 0 ? (
        <section className="flex flex-col gap-6">
          <SectionHeading title={`Mais em ${event.city}`} href="/eventos" />
          <EventGrid events={relatedEvents} favoriteIds={favoriteIds} signedIn={signedIn} />
        </section>
      ) : null}

      <p className="text-center text-sm text-nevoa">
        Algo errado com este evento?{' '}
        <a href={`mailto:${legalContact.supportEmail}`} className="font-semibold underline">
          Fale com a gente
        </a>
        .
      </p>
    </main>
  );
}

function AvailabilityTag({ event }: { event: PublicEventDetailDto }) {
  const ticketTypes = event.sessions.flatMap((session) => session.ticketTypes);
  const tag = event.soldOut
    ? { label: 'Esgotado', className: 'bg-grafite text-camarim' }
    : ticketTypes.some((ticketType) => ticketType.availability === 'low')
      ? { label: 'Últimos ingressos', className: 'bg-holofote text-tinta' }
      : ticketTypes.some((ticketType) => ticketType.availability === 'available')
        ? { label: 'Vendas abertas', className: 'bg-cortina-clara text-confirmado' }
        : { label: 'Vendas em breve', className: 'bg-areia text-grafite-suave' };
  return (
    <span
      className={`rounded-lg px-2.5 py-1 font-mono text-xs font-semibold uppercase ${tag.className}`}
    >
      {tag.label}
    </span>
  );
}

function policiesOf(event: PublicEventDetailDto) {
  const fee =
    event.serviceFeeBasisPoints === 0 && event.serviceFeeFixedCents === 0
      ? 'Sem taxa de serviço.'
      : `Taxa de serviço por ingresso: ${[
          event.serviceFeeBasisPoints > 0
            ? formatPercentFromBasisPoints(event.serviceFeeBasisPoints)
            : null,
          event.serviceFeeFixedCents > 0 ? formatCents(event.serviceFeeFixedCents) : null,
        ]
          .filter(Boolean)
          .join(' + ')}.`;
  const refund = [
    'Arrependimento: até 7 dias após a compra, desde que faltem mais de 48 horas para o evento, com devolução integral.',
    event.refundDeadlineHours !== null
      ? `Depois disso, a produção aceita cancelamento até ${event.refundDeadlineHours} horas antes${
          event.refundRetentionBasisPoints > 0
            ? `, retendo ${formatPercentFromBasisPoints(event.refundRetentionBasisPoints)}`
            : ''
        }${event.refundFeeRefundable ? '' : '; a taxa de serviço não volta'}.`
      : 'Depois desse prazo, não há reembolso, exceto se o evento for cancelado.',
    'Evento cancelado: devolução integral automática.',
  ];
  return [
    {
      title: 'Classificação',
      lines: [event.minimumAge ? `Proibido para menores de ${event.minimumAge} anos.` : 'Livre.'],
    },
    {
      title: 'Na entrada',
      lines: [
        'Leve um documento oficial com foto.',
        'Meia-entrada: apresente o comprovante do direito.',
        ...(event.requiresNominalTickets
          ? ['Ingresso nominal: o documento precisa ser do titular.']
          : []),
        'O QR do ingresso muda a cada 30 segundos; print não vale.',
      ],
    },
    {
      title: 'Compra',
      lines: [
        fee,
        ...(event.maxTicketsPerCpf
          ? [`Limite de ${event.maxTicketsPerCpf} ingressos por CPF.`]
          : []),
        'Pagamento com Pix ou cartão.',
      ],
    },
    { title: 'Cancelamento e reembolso', lines: refund },
  ];
}

function EventSkeleton() {
  return (
    <div
      className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:px-8 lg:grid-cols-[26rem_1fr]"
      aria-busy="true"
    >
      <div className="aspect-[4/5] animate-pulse rounded-cracha bg-areia" />
      <div className="flex flex-col gap-4">
        <div className="h-6 w-32 animate-pulse rounded bg-areia" />
        <div className="h-14 w-3/4 animate-pulse rounded-xl bg-areia" />
        <div className="h-28 animate-pulse rounded-cracha bg-areia" />
        <div className="h-48 animate-pulse rounded-cracha bg-areia" />
      </div>
    </div>
  );
}
