import {
  formatSessionDate,
  orderStatusLabels,
  statusLabelOf,
  ticketStatusLabels,
} from '@meurole/brand';
import type { TicketDto } from '@meurole/contracts';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { BigDate } from '@/components/big-date';
import { buttonClasses } from '@/components/button-classes';
import { StatusBadge } from '@/components/status-badge';
import { getApi, request } from '@/lib/api';

export const metadata: Metadata = { title: 'Meus ingressos' };

export default function TicketsPage() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-10 sm:px-6">
      <h1 className="font-display text-titulo font-extrabold tracking-apertado">Meus ingressos</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-cracha bg-areia" />}>
        <TicketList />
      </Suspense>
    </main>
  );
}

async function TicketList() {
  const api = await getApi();
  const [tickets, orders] = await Promise.all([
    request(api.GET('/v1/me/tickets')),
    request(api.GET('/v1/me/orders')),
  ]);
  const { upcoming, past } = splitByDate(tickets);
  const awaiting = orders.filter((order) => order.status === 'awaiting_payment');

  if (tickets.length === 0 && awaiting.length === 0)
    return (
      <section className="flex flex-col items-start gap-4 rounded-cracha border border-linha bg-cracha p-8">
        <p className="font-display text-2xl font-extrabold tracking-apertado">
          Nenhum ingresso por aqui ainda.
        </p>
        <Link href="/eventos" className={buttonClasses('primary')}>
          Encontrar eventos
        </Link>
      </section>
    );

  return (
    <>
      {awaiting.length > 0 ? (
        <section className="flex flex-col gap-3" aria-labelledby="aguardando">
          <h2 id="aguardando" className="text-sm font-semibold text-nevoa uppercase">
            Aguardando pagamento
          </h2>
          {awaiting.map((order) => (
            <Link
              key={order.id}
              href={`/pedido/${order.id}`}
              className="flex items-center justify-between gap-4 rounded-2xl bg-holofote-claro p-4 hover:bg-holofote/20"
            >
              <span className="font-semibold">{order.event.title}</span>
              <StatusBadge status={statusLabelOf(orderStatusLabels, order.status)} />
            </Link>
          ))}
        </section>
      ) : null}
      <TicketSection title="Próximos" tickets={upcoming} />
      <TicketSection title="Anteriores" tickets={past} />
    </>
  );
}

// Ingresso continua em "Próximos" até 6 horas depois do início, para quem chega atrasado.
function splitByDate(tickets: TicketDto[]) {
  const cutoff = Date.now() - 6 * 3_600_000;
  const upcoming = tickets
    .filter((ticket) => new Date(ticket.session.startsAt).getTime() >= cutoff)
    .sort((first, second) => first.session.startsAt.localeCompare(second.session.startsAt));
  return { upcoming, past: tickets.filter((ticket) => !upcoming.includes(ticket)) };
}

function TicketSection({ title, tickets }: { title: string; tickets: TicketDto[] }) {
  if (tickets.length === 0) return null;
  return (
    <section className="flex flex-col gap-3" aria-label={title}>
      <h2 className="text-sm font-semibold text-nevoa uppercase">{title}</h2>
      <ul className="flex flex-col gap-3">
        {tickets.map((ticket) => (
          <li key={ticket.id}>
            <Link
              href={`/ingressos/${ticket.id}`}
              className="flex items-center gap-5 rounded-cracha border border-linha bg-cracha p-4 transition-colors hover:border-grafite"
            >
              <BigDate isoDate={ticket.session.startsAt} className="text-3xl" />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-display text-lg font-extrabold tracking-apertado">
                  {ticket.event.title}
                </span>
                <span className="truncate text-sm text-nevoa">
                  {ticket.ticketTypeName} · {ticket.event.venueName} ·{' '}
                  {formatSessionDate(ticket.session.startsAt)}
                </span>
              </div>
              <StatusBadge status={statusLabelOf(ticketStatusLabels, ticket.status)} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
