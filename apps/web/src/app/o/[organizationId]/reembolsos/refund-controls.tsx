'use client';

import { useActionState, useState, useTransition } from 'react';
import { buttonClasses } from '@/components/button-classes';
import { Field, FormMessage, SubmitButton } from '@/components/form-controls';
import { idleResult, type ActionResult } from '@/lib/action-result';
import { approveRefund, rejectRefund, retryRefund } from './actions';

interface RefundReference {
  organizationId: string;
  refundId: string;
}

export function RefundControls({
  reference,
  status,
}: {
  reference: RefundReference;
  status: string;
}) {
  const [result, setResult] = useState<ActionResult>(idleResult);
  const [rejecting, setRejecting] = useState(false);
  const [pending, startTransition] = useTransition();
  const [rejectState, rejectAction] = useActionState(
    rejectRefund.bind(null, reference),
    idleResult,
  );

  function run(operation: (reference: RefundReference) => Promise<ActionResult>) {
    startTransition(async () => setResult(await operation(reference)));
  }

  return (
    <div className="flex w-full flex-col gap-3 sm:w-auto">
      <div className="flex flex-wrap gap-2">
        {status === 'requested' && !rejecting ? (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(approveRefund)}
              className={buttonClasses('secondary')}
            >
              {pending ? 'Aprovando…' : 'Aprovar'}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => setRejecting(true)}
              className={buttonClasses('quiet')}
            >
              Recusar
            </button>
          </>
        ) : null}
        {status === 'failed' ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(retryRefund)}
            className={buttonClasses('secondary')}
          >
            {pending ? 'Enviando…' : 'Tentar de novo'}
          </button>
        ) : null}
      </div>
      {rejecting ? (
        <form action={rejectAction} className="flex flex-col gap-3">
          <Field
            label="Motivo da recusa"
            name="reason"
            minLength={3}
            maxLength={500}
            hint="O comprador vê este texto."
            required
          />
          <FormMessage message={rejectState.message} ok={rejectState.ok} />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRejecting(false)}
              className={buttonClasses('quiet')}
            >
              Voltar
            </button>
            <SubmitButton variant="danger" pendingLabel="Recusando…">
              Confirmar recusa
            </SubmitButton>
          </div>
        </form>
      ) : null}
      <FormMessage message={result.message} ok={result.ok} />
    </div>
  );
}
