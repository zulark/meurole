import { eventStatusLabels, formatSessionDate, statusLabelOf } from '@meurole/brand';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { BigDate } from '@/components/big-date';
import { buttonClasses } from '@/components/button-classes';
import { PageSkeleton } from '@/components/page-skeleton';
import { StatusBadge } from '@/components/status-badge';
import { getApi, request } from '@/lib/api';
import { canAccess, requirePanelArea } from '@/lib/organization-access';
import { InstagramForm } from './instagram-form';

export const metadata: Metadata = { title: 'Eventos' };

export default function EventsPage({ params }: PageProps<'/o/[organizationId]/eventos'>) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EventsList params={params} />
    </Suspense>
  );
}

async function EventsList({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  const membership = await requirePanelArea(organizationId);
  const api = await getApi();
  const events = await request(
    api.GET('/v1/organizations/{organizationId}/events', { params: { path: { organizationId } } }),
  );

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-4xl leading-none font-extrabold tracking-apertado sm:text-titulo">
            Eventos
          </h1>
          <p className="text-nevoa">
            {events.length === 0
              ? 'Nenhum evento cadastrado ainda.'
              : `${events.length} evento(s) nesta empresa.`}
          </p>
        </div>
        {canAccess(membership.role, 'gestao') ? (
          <Link
            href={`/o/${organizationId}/eventos/novo`}
            className={`${buttonClasses()} min-h-11`}
          >
            Novo evento
          </Link>
        ) : null}
      </header>

      {canAccess(membership.role, 'gestao') ? (
        <InstagramForm
          organizationId={organizationId}
          organizationSlug={membership.slug}
          instagramHandle={membership.instagramHandle}
        />
      ) : null}

      {events.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-cracha border border-dashed border-linha bg-cracha p-6 sm:p-8">
          <span className="font-display text-2xl font-extrabold tracking-apertado">
            Comece pelo primeiro evento
          </span>
          <p className="max-w-lg text-nevoa">
            Cadastre local, data, tipo de ingresso e o primeiro lote. O evento fica em rascunho até
            você publicar.
          </p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {events.map((event) => (
            <li key={event.id}>
              <Link
                href={`/o/${organizationId}/eventos/${event.id}`}
                prefetch={true}
                className="flex items-center gap-3 rounded-cracha border border-linha bg-cracha p-3 transition-colors hover:border-grafite sm:gap-5 sm:p-4"
              >
                <span className="flex w-16 shrink-0 flex-col items-center rounded-xl bg-areia py-2.5 sm:w-20">
                  <BigDate
                    isoDate={event.nextSessionStartsAt}
                    className="text-xl leading-none sm:text-2xl"
                  />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate font-bold">{event.title}</span>
                  <span className="line-clamp-2 text-sm text-nevoa sm:truncate">
                    {event.venueName} · {event.city}/{event.state}
                    {event.nextSessionStartsAt
                      ? ` · ${formatSessionDate(event.nextSessionStartsAt)}`
                      : ''}
                  </span>
                  <span className="sm:hidden">
                    <StatusBadge status={statusLabelOf(eventStatusLabels, event.status)} />
                  </span>
                </span>
                <span className="hidden shrink-0 sm:block">
                  <StatusBadge status={statusLabelOf(eventStatusLabels, event.status)} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
