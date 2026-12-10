import {
  formatCents,
  formatDateTime,
  refundBasisLabels,
  refundOriginLabels,
  refundStatusLabels,
  statusLabelOf,
} from '@meurole/brand';
import type { RefundStatus } from '@meurole/contracts';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/page-skeleton';
import { StatusBadge } from '@/components/status-badge';
import { getApi, request } from '@/lib/api';
import { requirePanelArea } from '@/lib/organization-access';
import { RefundControls } from './refund-controls';

export const metadata: Metadata = { title: 'Reembolsos' };

const filters: { status: RefundStatus | null; label: string }[] = [
  { status: 'requested', label: 'Em análise' },
  { status: 'failed', label: 'Com falha' },
  { status: 'succeeded', label: 'Reembolsados' },
  { status: 'rejected', label: 'Recusados' },
  { status: null, label: 'Todos' },
];

export default function RefundsPage({
  params,
  searchParams,
}: PageProps<'/o/[organizationId]/reembolsos'>) {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-4xl leading-none font-extrabold tracking-apertado sm:text-titulo">
          Reembolsos
        </h1>
        <p className="text-nevoa">
          Pedidos dentro do arrependimento legal são aprovados sozinhos. Aqui ficam os que dependem
          da sua política.
        </p>
      </header>
      <Suspense fallback={<PageSkeleton />}>
        <RefundsList params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function RefundsList({
  params,
  searchParams,
}: {
  params: Promise<{ organizationId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { organizationId } = await params;
  await requirePanelArea(organizationId, 'reembolsos');
  const { status: statusParam } = await searchParams;
  const selectedStatus =
    filters.find((filter) => filter.status === statusParam)?.status ??
    (statusParam === 'todos' ? null : 'requested');

  const api = await getApi();
  const refunds = await request(
    api.GET('/v1/organizations/{organizationId}/refunds', {
      params: { path: { organizationId }, query: selectedStatus ? { status: selectedStatus } : {} },
    }),
  );

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Filtrar por status" className="flex flex-wrap gap-2">
        {filters.map((filter) => {
          const isActive = filter.status === selectedStatus;
          return (
            <Link
              key={filter.label}
              href={`/o/${organizationId}/reembolsos?status=${filter.status ?? 'todos'}`}
              aria-current={isActive ? 'page' : undefined}
              className={`flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold ${isActive ? 'bg-grafite text-camarim' : 'bg-areia text-grafite-suave hover:bg-linha'}`}
            >
              {filter.label}
            </Link>
          );
        })}
      </nav>

      {refunds.length === 0 ? (
        <p className="rounded-cracha border border-dashed border-linha bg-cracha p-6 text-nevoa sm:p-8">
          Nenhum reembolso neste filtro.
        </p>
      ) : (
        <ul className="grid gap-3">
          {refunds.map((refund) => (
            <li
              key={refund.id}
              className="flex flex-wrap items-start justify-between gap-4 rounded-cracha border border-linha bg-cracha p-4 sm:p-5"
            >
              <div className="flex min-w-0 flex-col gap-2 break-words">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-display text-2xl font-extrabold tracking-apertado">
                    {formatCents(refund.amountCents)}
                  </span>
                  <StatusBadge status={statusLabelOf(refundStatusLabels, refund.status)} />
                </div>
                <span className="text-sm">
                  {refundOriginLabels[refund.origin] ?? refund.origin} ·{' '}
                  {refundBasisLabels[refund.basis] ?? refund.basis}
                </span>
                <span className="font-mono text-xs text-nevoa">
                  Pedido {refund.orderId.slice(0, 8)} · {refund.items.length} ingresso(s) ·{' '}
                  {formatDateTime(refund.createdAt)}
                </span>
                {refund.reason ? (
                  <p className="text-sm text-grafite-suave">“{refund.reason}”</p>
                ) : null}
                {refund.failureReason ? (
                  <p className="text-sm text-alerta">Falha: {refund.failureReason}</p>
                ) : null}
                {refund.rejectionReason ? (
                  <p className="text-sm text-nevoa">Motivo da recusa: {refund.rejectionReason}</p>
                ) : null}
              </div>
              <RefundControls
                reference={{ organizationId, refundId: refund.id }}
                status={refund.status}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
