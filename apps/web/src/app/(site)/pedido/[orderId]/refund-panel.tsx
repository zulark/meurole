'use client';

import { formatCents, refundBasisLabels } from '@meurole/brand';
import type { RefundQuoteDto } from '@meurole/contracts';
import { useActionState } from 'react';
import { buttonClasses } from '@/components/button-classes';
import { idleResult } from '@/lib/action-result';
import { requestRefund } from './actions';

export function RefundPanel({ orderId, quote }: { orderId: string; quote: RefundQuoteDto }) {
  const [state, action, isPending] = useActionState(requestRefund.bind(null, orderId), idleResult);

  if (!quote.eligible)
    return (
      <p className="rounded-2xl bg-areia p-4 text-sm text-grafite-suave">
        {quote.ineligibleReason ?? 'Este pedido não pode mais ser reembolsado.'}
      </p>
    );

  return (
    <form
      action={action}
      className="flex flex-col gap-3 rounded-2xl border border-linha bg-cracha p-5"
    >
      <p>
        Você recebe <strong>{formatCents(quote.totalCents)}</strong>
        {quote.basis ? ` (${refundBasisLabels[quote.basis] ?? quote.basis})` : ''}.
        {quote.autoApprove ? ' A devolução é automática.' : ' A produção analisa o pedido.'}
      </p>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Motivo (opcional)
        <textarea
          name="reason"
          maxLength={500}
          rows={2}
          className="rounded-xl border border-linha bg-camarim px-3 py-2 text-base font-normal sm:text-sm"
        />
      </label>
      <button
        type="submit"
        disabled={isPending || state.ok}
        className={`${buttonClasses('danger')} min-h-11 self-start text-left`}
      >
        {isPending ? 'Enviando…' : 'Pedir reembolso de todos os ingressos'}
      </button>
      {state.message ? (
        <p className={`text-sm ${state.ok ? 'text-confirmado' : 'text-alerta'}`} role="status">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
