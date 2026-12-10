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
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
      <h1 className="font-display text-4xl leading-none font-extrabold tracking-apertado sm:text-titulo">
        Meus ingressos
      </h1>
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
      <section className="flex flex-col items-start gap-4 rounded-cracha border border-linha bg-cracha p-6 sm:p-8">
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
              className="flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-holofote-claro p-4 hover:bg-holofote/20"
            >
              <span className="min-w-0 font-semibold break-words">{order.event.title}</span>
              <span className="shrink-0">
                <StatusBadge status={statusLabelOf(orderStatusLabels, order.status)} />
              </span>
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
              className="flex items-center gap-3 rounded-cracha border border-linha bg-cracha p-4 transition-colors hover:border-grafite sm:gap-5"
            >
              <BigDate
                isoDate={ticket.session.startsAt}
                className="shrink-0 text-2xl sm:text-3xl"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="line-clamp-2 font-display text-lg leading-tight font-extrabold tracking-apertado break-words sm:truncate">
                  {ticket.event.title}
                </span>
                <span className="line-clamp-2 text-sm text-nevoa sm:truncate">
                  {ticket.ticketTypeName} · {ticket.event.venueName} ·{' '}
                  {formatSessionDate(ticket.session.startsAt)}
                </span>
                {/* No celular o status desce para baixo do texto e o título ganha a largura toda. */}
                <span className="mt-1 sm:hidden">
                  <StatusBadge status={statusLabelOf(ticketStatusLabels, ticket.status)} />
                </span>
              </div>
              <span className="hidden shrink-0 sm:block">
                <StatusBadge status={statusLabelOf(ticketStatusLabels, ticket.status)} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
