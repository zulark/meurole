import {
  formatDateTime,
  formatSessionDate,
  statusLabelOf,
  ticketStatusLabels,
} from '@meurole/brand';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { BigDate } from '@/components/big-date';
import { StatusBadge } from '@/components/status-badge';
import { getApi, requestOrNull } from '@/lib/api';
import { RotatingQr } from './rotating-qr';

export const metadata: Metadata = { title: 'Ingresso' };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function TicketPage({ params }: PageProps<'/ingressos/[ticketId]'>) {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-4 py-10">
      <Suspense fallback={<div className="h-[36rem] animate-pulse rounded-cracha bg-areia" />}>
        <Credential params={params} />
      </Suspense>
    </main>
  );
}

async function Credential({ params }: Pick<PageProps<'/ingressos/[ticketId]'>, 'params'>) {
  const { ticketId } = await params;
  if (!UUID_PATTERN.test(ticketId)) notFound();
  const api = await getApi();
  const ticket = await requestOrNull(
    api.GET('/v1/me/tickets/{ticketId}', { params: { path: { ticketId } } }),
  );
  if (!ticket) notFound();

  return (
    <>
      <div className="flex flex-col items-center">
        <div className="h-16 w-6 bg-holofote" aria-hidden="true" />
        <article className="-mt-2 flex w-full animate-desce-cordao flex-col overflow-hidden rounded-cracha bg-cracha shadow-cordao">
          <div className="flex justify-center pt-4">
            <span
              className="h-3 w-14 rounded-full border-2 border-grafite bg-areia"
              aria-hidden="true"
            />
          </div>
          <div className="flex items-start justify-between gap-4 px-5 pt-4 sm:px-6">
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-xs font-semibold text-nevoa uppercase">Credencial</span>
              <h1 className="font-display text-2xl leading-tight font-extrabold tracking-apertado break-words">
                {ticket.event.title}
              </h1>
            </div>
            <BigDate isoDate={ticket.session.startsAt} className="shrink-0 text-3xl" />
          </div>
          <div className="px-5 py-5 sm:px-6">
            {ticket.status === 'valid' ? (
              <RotatingQr ticketId={ticket.id} />
            ) : (
              <div className="flex flex-col items-center gap-2 rounded-2xl bg-areia p-8 text-center">
                <StatusBadge status={statusLabelOf(ticketStatusLabels, ticket.status)} />
                <p className="text-sm text-nevoa">
                  {ticket.status === 'used'
                    ? 'Este ingresso já foi usado na entrada.'
                    : 'Este ingresso foi cancelado.'}
                </p>
              </div>
            )}
          </div>
          <dl className="grid grid-cols-2 gap-4 border-t border-dashed border-linha px-5 py-5 text-sm break-words sm:px-6">
            <div>
              <dt className="text-xs text-nevoa uppercase">Quando</dt>
              <dd className="font-semibold">{formatSessionDate(ticket.session.startsAt)}</dd>
              {ticket.session.doorsOpenAt ? (
                <dd className="text-nevoa">Portões {formatDateTime(ticket.session.doorsOpenAt)}</dd>
              ) : null}
            </div>
            <div>
              <dt className="text-xs text-nevoa uppercase">Onde</dt>
              <dd className="font-semibold">{ticket.event.venueName}</dd>
              <dd className="text-nevoa">
                {ticket.event.city}/{ticket.event.state}
              </dd>
            </div>
            {ticket.holderName ? (
              <div className="col-span-2">
                <dt className="text-xs text-nevoa uppercase">Titular</dt>
                <dd className="font-semibold">
                  {ticket.holderName}
                  {ticket.holderCpfMasked ? ` · ${ticket.holderCpfMasked}` : ''}
                </dd>
              </div>
            ) : null}
          </dl>
          <div className="flex items-center justify-between gap-3 bg-holofote px-5 py-3 font-mono text-xs font-semibold text-tinta uppercase sm:px-6">
            <span className="min-w-0 truncate">Acesso · {ticket.ticketTypeName}</span>
            <span className="shrink-0">{ticket.priceVariant === 'half' ? 'Meia' : 'Inteira'}</span>
          </div>
        </article>
      </div>
      <div className="flex justify-between text-sm font-semibold">
        <Link href="/ingressos" className="-my-2 py-3 text-nevoa hover:text-grafite">
          ← Meus ingressos
        </Link>
        <Link
          href={`/pedido/${ticket.orderId}`}
          className="-my-2 py-3 text-holofote-escuro hover:underline"
        >
          Ver pedido
        </Link>
      </div>
    </>
  );
}
