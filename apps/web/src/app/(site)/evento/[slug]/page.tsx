import {
  categoryLabel,
  formatCents,
  formatPercentFromBasisPoints,
  formatSessionDate,
  legalContact,
} from '@meurole/brand';
import type { PublicEventDetailDto } from '@meurole/contracts';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { Suspense } from 'react';
import { BigDate } from '@/components/big-date';
import { EventGrid } from '@/components/site/event-card';
import { EventCover } from '@/components/site/event-cover';
import { FavoriteButton } from '@/components/site/favorite-button';
import { BadgeSlot, Lanyard } from '@/components/site/lanyard';
import { SectionHeading } from '@/components/site/section-heading';
import { getPublicApi, request, requestOrNull } from '@/lib/api';
import { getFavoriteIds } from '@/lib/favorites';
import { isCurrentMember } from '@/lib/membership';
import { getSessionUser } from '@/lib/session';
import { OrganizerCard } from './organizer-card';
import { ShareButton } from './share-button';
import { TicketSelector } from './ticket-selector';
import { VenueMap } from './venue-map';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REFERENCE_PATTERN = /^[a-z0-9-]{1,80}$/;

async function loadEvent(reference: string) {
  if (!UUID_PATTERN.test(reference) && !REFERENCE_PATTERN.test(reference)) return null;
  const api = await getPublicApi();
  return requestOrNull(
    api.GET('/v1/catalog/events/{eventReference}', {
      params: { path: { eventReference: reference } },
    }),
  );
}

export async function generateMetadata({ params }: PageProps<'/evento/[slug]'>): Promise<Metadata> {
  const event = await loadEvent((await params).slug);
  if (!event) return { title: 'Evento não encontrado' };
  const when = event.nextSessionStartsAt
    ? ` · ${formatSessionDate(event.nextSessionStartsAt, event.timezone)}`
    : '';
  return {
    title: event.title,
    description: `${event.venueName}, ${event.city}/${event.state}${when}`,
    alternates: { canonical: `/evento/${event.slug}` },
    openGraph: event.coverImageUrl ? { images: [event.coverImageUrl] } : undefined,
  };
}

export default function EventPage({ params }: PageProps<'/evento/[slug]'>) {
  return (
    <Suspense fallback={<EventSkeleton />}>
      <EventDetail params={params} />
    </Suspense>
  );
}

async function EventDetail({ params }: Pick<PageProps<'/evento/[slug]'>, 'params'>) {
  const { slug } = await params;
  const event = await loadEvent(slug);
  if (!event) notFound();
  // Links antigos (pedidos, ingressos) usam o UUID; a URL pública é a do slug.
  if (slug !== event.slug) permanentRedirect(`/evento/${event.slug}`);

  const publicApi = await getPublicApi();
  const [user, favoriteIds, isMember, related, organizer] = await Promise.all([
    getSessionUser(),
    getFavoriteIds(),
    isCurrentMember(),
    request(
      publicApi.GET('/v1/catalog/events', {
        params: { query: { city: event.city, state: event.state, sort: 'popular', pageSize: 5 } },
      }),
    ),
    requestOrNull(
      publicApi.GET('/v1/catalog/organizers/{slug}', {
        params: { path: { slug: event.organizationSlug } },
      }),
    ),
  ]);
  const signedIn = Boolean(user);
  const category = categoryLabel(event.category);
  const relatedEvents = related.items.filter((item) => item.id !== event.id).slice(0, 4);
  const hasQueue = event.sessions.some((session) => session.queueMode === 'always');
  const houseRules = (event.houseRules ?? '')
    .split('\n')
    .map((rule) => rule.trim())
    .filter(Boolean);

  return (
    <main className="largura-site flex flex-col gap-14 overflow-x-clip px-4 py-6 sm:px-6 sm:py-8">
      {/* Desktop: grade de duas colunas com nome e data lado a lado no topo. No celular a ordem
          (order-*) empilha flier, nome, data, ingressos e produtora. */}
      <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:grid-rows-[auto_auto_auto_1fr] lg:gap-x-10 lg:gap-y-8 lg:[grid-template-areas:'titulo_data'_'flier_conteudo'_'produtora_conteudo'_'._conteudo'] 2xl:grid-cols-[minmax(0,32rem)_minmax(0,1fr)]">
        <header className="order-2 flex flex-col justify-end gap-4 lg:[grid-area:titulo]">
          <div className="flex flex-wrap items-center gap-2">
            <AvailabilityTag event={event} />
            {category ? (
              <span className="font-mono text-xs font-semibold text-holofote-escuro uppercase">
                {category}
              </span>
            ) : null}
          </div>
          <h1 className="font-display text-4xl leading-none font-extrabold tracking-apertado text-balance sm:text-5xl">
            {event.title}
          </h1>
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

        <dl className="order-3 grid content-center gap-4 rounded-cracha border border-linha bg-cracha p-5 sm:grid-cols-2 sm:gap-0 lg:[grid-area:data]">
          <div className="flex items-center gap-4 sm:pr-5">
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
          <div className="border-t border-linha pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
            <dt className="text-xs font-semibold text-nevoa uppercase">Onde</dt>
            <dd className="font-semibold">{event.venueName}</dd>
            <dd className="text-sm text-nevoa">
              {[event.venueAddress, `${event.city}/${event.state}`].filter(Boolean).join(' · ')}
            </dd>
          </div>
        </dl>

        <div className="order-1 flex flex-col items-center lg:[grid-area:flier]">
          <Lanyard className="h-10" />
          <div className="pendurado-entrada relative -mt-1 aspect-[4/5] w-full overflow-hidden rounded-cracha bg-areia shadow-cordao">
            <EventCover
              title={event.title}
              coverImageUrl={event.coverImageUrl}
              sizes="(min-width: 1536px) 512px, (min-width: 1024px) 416px, 100vw"
              priority
            />
            <BadgeSlot />
          </div>
        </div>

        <div className="order-4 flex flex-col gap-12 lg:[grid-area:conteudo]">
          <section className="flex flex-col gap-5" aria-labelledby="ingressos">
            <div className="flex flex-col gap-2">
              <h2 id="ingressos" className="font-display text-3xl font-extrabold tracking-apertado">
                Ingressos
              </h2>
              {hasQueue ? (
                <div className="flex items-start gap-3 rounded-2xl border border-holofote/40 bg-holofote-claro p-4">
                  <span
                    className="mt-1.5 size-2.5 shrink-0 animate-pulse rounded-full bg-holofote"
                    aria-hidden="true"
                  />
                  <p className="text-sm">
                    <strong>Venda com fila virtual.</strong> Quando você tentar comprar, entra numa
                    fila e compra na sua vez, sem precisar atualizar a página. A fila protege contra
                    robôs e garante a ordem de chegada.
                  </p>
                </div>
              ) : null}
            </div>
            <TicketSelector event={event} signedIn={signedIn} isMember={isMember} />
          </section>

          {event.description ? (
            <section className="flex flex-col gap-3" aria-labelledby="sobre">
              <h2 id="sobre" className="font-display text-3xl font-extrabold tracking-apertado">
                Sobre o evento
              </h2>
              <p className="text-lg leading-relaxed whitespace-pre-line text-grafite-suave">
                {event.description}
              </p>
            </section>
          ) : null}
        </div>

        {organizer ? (
          <OrganizerCard
            className="order-5 lg:[grid-area:produtora]"
            organizer={organizer}
            currentEventId={event.id}
          />
        ) : null}
      </div>

      <VenueMap
        venueName={event.venueName}
        address={
          // Busca pelo endereço: o nome do local nem sempre existe no Google.
          event.venueAddress
            ? `${event.venueAddress.replace(/ · /g, ', ')}, ${event.city} - ${event.state}`
            : `${event.venueName}, ${event.city} - ${event.state}`
        }
      />

      <section
        className="flex flex-col gap-8 border-t border-linha pt-10"
        aria-labelledby="antes-de-ir"
      >
        <h2 id="antes-de-ir" className="font-display text-2xl font-extrabold tracking-apertado">
          Antes de ir
        </h2>
        {houseRules.length > 0 ? (
          <div className="flex flex-col gap-3">
            <h3 className="font-semibold">Normas da casa</h3>
            <ul className="grid gap-x-12 gap-y-2 text-sm leading-relaxed text-grafite-suave sm:grid-cols-2">
              {houseRules.map((rule) => (
                <li key={rule} className="flex gap-3">
                  <span
                    className="mt-[0.6em] h-0.5 w-3 shrink-0 rounded-full bg-holofote"
                    aria-hidden="true"
                  />
                  {rule}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="grid gap-x-12 gap-y-6 text-sm leading-relaxed text-grafite-suave sm:grid-cols-2">
          {policiesOf(event).map((policy) => (
            <div key={policy.title}>
              <h3 className="mb-1 font-semibold text-grafite">{policy.title}</h3>
              <p>{policy.lines.join(' ')}</p>
            </div>
          ))}
        </div>
      </section>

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
      className="largura-site grid  gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[26rem_1fr] lg:gap-8"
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
