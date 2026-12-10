import {
  categoryLabel,
  eventStatusLabels,
  formatCents,
  formatDateTime,
  formatPercentFromBasisPoints,
  formatSessionDate,
  statusLabelOf,
  type StatusLabel,
} from '@meurole/brand';
import type { LotDto, SalesWindowDto } from '@meurole/contracts';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { BigDate } from '@/components/big-date';
import { PageSkeleton } from '@/components/page-skeleton';
import { StatusBadge } from '@/components/status-badge';
import { getApi, request } from '@/lib/api';
import { canAccess, requirePanelArea } from '@/lib/organization-access';
import { CoverUploader } from './cover-uploader';
import { HouseRulesForm } from './house-rules-form';
import {
  AddLotForm,
  AddSalesWindowForm,
  AddTicketTypeForm,
  EventStatusControls,
  SessionQueueForm,
} from './event-controls';

export const metadata: Metadata = { title: 'Evento' };

export default function EventPage({ params }: PageProps<'/o/[organizationId]/eventos/[eventId]'>) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EventDetail params={params} />
    </Suspense>
  );
}

function lotStatuses(lots: LotDto[], eventIsOnSale: boolean): StatusLabel[] {
  let currentFound = false;
  return lots.map((lot) => {
    const remaining = lot.quantity - lot.sold - lot.held;
    if (remaining <= 0) return { label: 'Esgotado', tone: 'neutral' };
    if (!currentFound) {
      currentFound = true;
      return eventIsOnSale
        ? { label: 'Vendendo', tone: 'positive' }
        : { label: 'Próximo', tone: 'attention' };
    }
    return { label: 'Aguardando', tone: 'neutral' };
  });
}

const salesWindowKindLabels: Record<SalesWindowDto['kind'], string> = {
  public: 'Venda geral',
  code: 'Código de acesso',
  list: 'Lista',
  members: 'Membros do clube',
};

function StatTile({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`flex flex-col gap-1.5 rounded-cracha p-4 ${highlight ? 'bg-holofote-claro' : 'bg-cracha border border-linha'}`}
    >
      <span
        className={`text-xs font-semibold ${highlight ? 'text-holofote-escuro' : 'text-nevoa'}`}
      >
        {label}
      </span>
      <span
        className={`font-display text-numero font-extrabold tracking-apertado ${highlight ? 'text-holofote-escuro' : ''}`}
      >
        {value}
      </span>
    </div>
  );
}

async function EventDetail({
  params,
}: {
  params: Promise<{ organizationId: string; eventId: string }>;
}) {
  const { organizationId, eventId } = await params;
  const membership = await requirePanelArea(organizationId);
  const canManage = canAccess(membership.role, 'gestao');
  const canSeeRefunds = canAccess(membership.role, 'reembolsos');
  const api = await getApi();
  const [event, pendingRefunds] = await Promise.all([
    request(
      api.GET('/v1/organizations/{organizationId}/events/{eventId}', {
        params: { path: { organizationId, eventId } },
      }),
    ),
    canSeeRefunds
      ? request(
          api.GET('/v1/organizations/{organizationId}/refunds', {
            params: { path: { organizationId }, query: { status: 'requested' } },
          }),
        )
      : Promise.resolve(null),
  ]);

  const allLots = event.sessions.flatMap((session) =>
    session.ticketTypes.flatMap((ticketType) => ticketType.lots),
  );
  const soldCount = allLots.reduce((total, lot) => total + lot.sold, 0);
  const heldCount = allLots.reduce((total, lot) => total + lot.held, 0);
  const capacity = allLots.reduce((total, lot) => total + lot.quantity, 0);
  const occupancy = capacity > 0 ? Math.round((soldCount / capacity) * 100) : 0;
  const eventIsOnSale = event.status === 'published';
  const reference = { organizationId, eventId };

  return (
    <div className="flex flex-col gap-8">
      <Link
        href={`/o/${organizationId}/eventos`}
        className="-my-2 self-start py-2 text-sm font-semibold text-nevoa hover:text-grafite"
      >
        ← Eventos
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-6">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={statusLabelOf(eventStatusLabels, event.status)} />
            {event.category ? (
              <span className="text-sm text-nevoa">{categoryLabel(event.category)}</span>
            ) : null}
          </div>
          <h1 className="font-display text-4xl leading-none font-extrabold tracking-apertado break-words sm:text-titulo">
            {event.title}
          </h1>
          <p className="text-nevoa">
            {event.venueName} · {event.city}/{event.state}
          </p>
        </div>
        {canManage ? <EventStatusControls reference={reference} status={event.status} /> : null}
      </header>

      {canManage ? (
        <div className="flex flex-col gap-4">
          <CoverUploader
            kind="cover"
            reference={reference}
            title={event.title}
            imageUrl={event.coverImageUrl}
          />
          <CoverUploader
            kind="banner"
            reference={reference}
            title={event.title}
            imageUrl={event.bannerImageUrl}
          />
        </div>
      ) : null}

      {canManage && event.status !== 'canceled' ? (
        <HouseRulesForm reference={reference} houseRules={event.houseRules} />
      ) : null}

      <section aria-label="Resumo de vendas" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Vendidos" value={String(soldCount)} />
        <StatTile label="Em checkout agora" value={String(heldCount)} />
        <StatTile label="Ocupação" value={`${occupancy}%`} />
        {pendingRefunds ? (
          <Link href={`/o/${organizationId}/reembolsos`} className="contents">
            <StatTile
              label="Reembolsos em análise na empresa"
              value={String(pendingRefunds.length)}
              highlight={pendingRefunds.length > 0}
            />
          </Link>
        ) : null}
      </section>

      <section className="flex flex-col gap-2 rounded-cracha border border-linha bg-cracha p-4 text-sm sm:flex-row sm:flex-wrap sm:gap-x-8">
        <span>
          <span className="text-nevoa">Taxa de serviço: </span>
          <strong>{formatPercentFromBasisPoints(event.serviceFeeBasisPoints)}</strong>
        </span>
        <span>
          <span className="text-nevoa">Reembolso: </span>
          <strong>
            {event.refundDeadlineHours === null
              ? 'só arrependimento legal (7 dias)'
              : `até ${event.refundDeadlineHours}h antes, retenção de ${formatPercentFromBasisPoints(event.refundRetentionBasisPoints)}`}
          </strong>
        </span>
        <span>
          <span className="text-nevoa">Aprovação: </span>
          <strong>{event.refundAutoApprove ? 'automática' : 'manual'}</strong>
        </span>
        {event.publishedAt ? (
          <span>
            <span className="text-nevoa">Publicado em </span>
            <strong>{formatDateTime(event.publishedAt, event.timezone)}</strong>
          </span>
        ) : null}
      </section>

      {event.sessions.map((session) => (
        <section key={session.id} className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <BigDate isoDate={session.startsAt} className="shrink-0 text-numero leading-none" />
            <div className="flex min-w-0 flex-col">
              <h2 className="font-bold">{formatSessionDate(session.startsAt, event.timezone)}</h2>
              <span className="text-sm text-nevoa">
                {session.doorsOpenAt
                  ? `Portões ${formatSessionDate(session.doorsOpenAt, event.timezone)}`
                  : 'Horário de portões não definido'}
                {session.status === 'canceled' ? ' · sessão cancelada' : ''}
                {session.queueMode === 'always'
                  ? ` · fila virtual${session.queueMemberShareBasisPoints > 0 ? `, ${formatPercentFromBasisPoints(session.queueMemberShareBasisPoints)} das vagas para membros` : ''}`
                  : ''}
              </span>
            </div>
          </div>

          {session.ticketTypes.map((ticketType) => {
            const statuses = lotStatuses(ticketType.lots, eventIsOnSale);
            return (
              <div
                key={ticketType.id}
                className="flex min-w-0 flex-col gap-3 rounded-cracha border border-linha bg-cracha p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-xl font-extrabold tracking-apertado">
                    {ticketType.name}
                  </h3>
                  <span className="text-xs text-nevoa">
                    Até {ticketType.maxPerOrder} por pedido ·{' '}
                    {ticketType.halfPriceEnabled ? 'com meia-entrada' : 'sem meia-entrada'}
                  </span>
                </div>
                <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                  <table className="w-full min-w-xl text-left text-sm">
                    <thead>
                      <tr className="text-xs text-nevoa">
                        <th scope="col" className="py-2 font-semibold">
                          Lote
                        </th>
                        <th scope="col" className="py-2 font-semibold">
                          Preço
                        </th>
                        <th scope="col" className="py-2 font-semibold">
                          Vendidos
                        </th>
                        <th scope="col" className="py-2 font-semibold">
                          Disponíveis
                        </th>
                        <th scope="col" className="py-2 font-semibold">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {ticketType.lots.map((lot, index) => (
                        <tr key={lot.id} className="border-t border-linha">
                          <td className="py-2.5 font-semibold">{lot.name}</td>
                          <td className="py-2.5 font-mono">
                            {formatCents(lot.priceCents)}
                            {lot.halfPriceCents !== null ? (
                              <span className="text-nevoa">
                                {' '}
                                · meia {formatCents(lot.halfPriceCents)}
                              </span>
                            ) : null}
                          </td>
                          <td className="py-2.5 font-mono">
                            {lot.sold}/{lot.quantity}
                          </td>
                          <td className="py-2.5 font-mono">
                            {Math.max(0, lot.quantity - lot.sold - lot.held)}
                          </td>
                          <td className="py-2.5">
                            <StatusBadge
                              status={statuses[index] ?? { label: '—', tone: 'neutral' }}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {canManage && event.status !== 'canceled' ? (
                  <AddLotForm
                    reference={reference}
                    ticketTypeId={ticketType.id}
                    halfPriceEnabled={ticketType.halfPriceEnabled}
                    nextLotNumber={ticketType.lots.length + 1}
                  />
                ) : null}
              </div>
            );
          })}

          {canManage && event.status !== 'canceled' ? (
            <AddTicketTypeForm
              reference={reference}
              sessionId={session.id}
              memberPresales={session.salesWindows.filter(
                (salesWindow) => salesWindow.kind === 'members',
              )}
            />
          ) : null}

          <div className="flex flex-col gap-3 rounded-cracha border border-linha bg-cracha p-5">
            <h3 className="font-display text-xl font-extrabold tracking-apertado">
              Janelas de venda
            </h3>
            {session.salesWindows.length > 0 ? (
              <ul className="flex flex-col divide-y divide-linha text-sm">
                {session.salesWindows.map((salesWindow) => (
                  <li
                    key={salesWindow.id}
                    className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5"
                  >
                    <span className="flex flex-col">
                      <span className="font-semibold">{salesWindow.name}</span>
                      <span className="text-xs text-nevoa">
                        {salesWindowKindLabels[salesWindow.kind]} ·{' '}
                        {salesWindow.ticketTypeIds
                          .map(
                            (ticketTypeId) =>
                              session.ticketTypes.find(
                                (ticketType) => ticketType.id === ticketTypeId,
                              )?.name,
                          )
                          .filter(Boolean)
                          .join(', ')}
                        {salesWindow.maxTicketsPerUser
                          ? ` · até ${salesWindow.maxTicketsPerUser} por pessoa`
                          : ''}
                      </span>
                    </span>
                    <span className="font-mono text-xs text-grafite-suave">
                      {formatSessionDate(salesWindow.startsAt, event.timezone)} até{' '}
                      {formatSessionDate(salesWindow.endsAt, event.timezone)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-nevoa">Nenhuma janela de venda nesta sessão.</p>
            )}
            {canManage && event.status !== 'canceled' ? (
              <>
                <AddSalesWindowForm
                  reference={reference}
                  sessionId={session.id}
                  timezone={event.timezone}
                  ticketTypes={session.ticketTypes}
                />
                <SessionQueueForm
                  reference={reference}
                  sessionId={session.id}
                  queueMode={session.queueMode}
                  memberShareBasisPoints={session.queueMemberShareBasisPoints}
                />
              </>
            ) : null}
          </div>
        </section>
      ))}
    </div>
  );
}
