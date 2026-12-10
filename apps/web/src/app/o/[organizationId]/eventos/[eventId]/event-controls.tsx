'use client';

import { useState, useTransition } from 'react';
import { buttonClasses } from '@/components/button-classes';
import { CheckboxField, Field, FormMessage, SubmitButton } from '@/components/form-controls';
import { useActionState } from 'react';
import { idleResult, type ActionResult } from '@/lib/action-result';
import { addLot, addTicketType, cancelEvent, publishEvent } from './actions';

interface EventReference {
  organizationId: string;
  eventId: string;
}

export function EventStatusControls({
  reference,
  status,
}: {
  reference: EventReference;
  status: string;
}) {
  const [result, setResult] = useState<ActionResult>(idleResult);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [pending, startTransition] = useTransition();

  function run(operation: (reference: EventReference) => Promise<ActionResult>) {
    startTransition(async () => {
      setResult(await operation(reference));
      setConfirmingCancel(false);
    });
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <div className="flex flex-wrap gap-2 sm:justify-end">
        {status === 'draft' ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(publishEvent)}
            className={buttonClasses()}
          >
            {pending ? 'Publicando…' : 'Publicar evento'}
          </button>
        ) : null}
        {status !== 'canceled' && !confirmingCancel ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => setConfirmingCancel(true)}
            className={buttonClasses('quiet')}
          >
            Cancelar evento
          </button>
        ) : null}
        {confirmingCancel ? (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => setConfirmingCancel(false)}
              className={buttonClasses('quiet')}
            >
              Manter evento
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(cancelEvent)}
              className={buttonClasses('danger')}
            >
              {pending ? 'Cancelando…' : 'Confirmar cancelamento'}
            </button>
          </>
        ) : null}
      </div>
      {confirmingCancel ? (
        <p className="max-w-sm text-xs text-nevoa sm:text-right">
          Todos os ingressos serão cancelados e os pedidos pagos reembolsados integralmente. Não dá
          para desfazer.
        </p>
      ) : null}
      <FormMessage message={result.message} ok={result.ok} />
    </div>
  );
}

function Disclosure({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-xl border border-dashed border-linha px-4 py-1 open:border-solid open:bg-camarim">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-holofote-escuro select-none">
        {label}
      </summary>
      <div className="pt-2 pb-3">{children}</div>
    </details>
  );
}

export function AddTicketTypeForm({
  reference,
  sessionId,
}: {
  reference: EventReference;
  sessionId: string;
}) {
  const [state, action] = useActionState(
    addTicketType.bind(null, { ...reference, sessionId }),
    idleResult,
  );
  return (
    <Disclosure label="Novo tipo de ingresso">
      <form action={action} className="grid gap-4 sm:grid-cols-4">
        <Field
          label="Nome"
          name="ticketTypeName"
          placeholder="Camarote"
          className="sm:col-span-2"
          required
        />
        <Field label="Preço (R$)" name="priceCents" inputMode="decimal" required />
        <Field label="Quantidade" name="quantity" type="number" min={1} required />
        <Field
          label="Máximo por pedido"
          name="maxPerOrder"
          type="number"
          min={1}
          max={20}
          defaultValue={6}
        />
        <div className="flex items-end sm:col-span-3">
          <CheckboxField label="Vender meia-entrada" name="halfPriceEnabled" defaultChecked />
        </div>
        <div className="flex flex-col gap-3 sm:col-span-4">
          <FormMessage message={state.message} ok={state.ok} />
          <div>
            <SubmitButton variant="secondary" pendingLabel="Criando…">
              Criar tipo de ingresso
            </SubmitButton>
          </div>
        </div>
      </form>
    </Disclosure>
  );
}

export function AddLotForm({
  reference,
  ticketTypeId,
  halfPriceEnabled,
  nextLotNumber,
}: {
  reference: EventReference;
  ticketTypeId: string;
  halfPriceEnabled: boolean;
  nextLotNumber: number;
}) {
  const [state, action] = useActionState(
    addLot.bind(null, { ...reference, ticketTypeId, halfPriceEnabled }),
    idleResult,
  );
  return (
    <Disclosure label="Novo lote">
      <form action={action} className="grid gap-4 sm:grid-cols-3">
        <Field label="Nome" name="lotName" defaultValue={`${nextLotNumber}º lote`} required />
        <Field label="Preço (R$)" name="priceCents" inputMode="decimal" required />
        <Field label="Quantidade" name="quantity" type="number" min={1} required />
        <div className="flex flex-col gap-3 sm:col-span-3">
          <FormMessage message={state.message} ok={state.ok} />
          <div>
            <SubmitButton variant="secondary" pendingLabel="Criando…">
              Criar lote
            </SubmitButton>
          </div>
        </div>
      </form>
    </Disclosure>
  );
}
