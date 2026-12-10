'use client';

import { useState, useTransition } from 'react';
import { buttonClasses } from '@/components/button-classes';
import {
  CheckboxField,
  Field,
  FormMessage,
  SelectField,
  SubmitButton,
} from '@/components/form-controls';
import { useActionState } from 'react';
import { idleResult, type ActionResult } from '@/lib/action-result';
import {
  addLot,
  addTicketType,
  cancelEvent,
  createSalesWindow,
  publishEvent,
  updateSessionQueue,
} from './actions';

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
  memberPresales,
}: {
  reference: EventReference;
  sessionId: string;
  memberPresales: { id: string; name: string }[];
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
        {memberPresales.length > 0 ? (
          <div className="flex flex-col gap-1.5 sm:col-span-4">
            <SelectField
              label="Onde vender"
              name="salesWindowId"
              options={[
                { value: '', label: 'Venda geral' },
                ...memberPresales.map((salesWindow) => ({
                  value: salesWindow.id,
                  label: `Só em ${salesWindow.name} (membros do clube)`,
                })),
              ]}
            />
            <span className="text-xs text-nevoa">
              Um tipo só da pré-venda forma a cota dos membros, sem tirar do estoque da venda geral.
            </span>
          </div>
        ) : null}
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

const MEMBER_SHARE_WARNING_PERCENT = 30;

export function SessionQueueForm({
  reference,
  sessionId,
  queueMode,
  memberShareBasisPoints,
}: {
  reference: EventReference;
  sessionId: string;
  queueMode: 'off' | 'always';
  memberShareBasisPoints: number;
}) {
  const [state, action] = useActionState(
    updateSessionQueue.bind(null, { ...reference, sessionId }),
    idleResult,
  );
  const [memberSharePercent, setMemberSharePercent] = useState(
    state.values?.memberSharePercent ?? String(memberShareBasisPoints / 100),
  );
  const percent = Number(memberSharePercent.replace(',', '.'));
  return (
    <Disclosure label="Fila virtual e prioridade de membros">
      <form action={action} className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Fila virtual"
          name="queueMode"
          defaultValue={state.values?.queueMode ?? queueMode}
          options={[
            { value: 'off', label: 'Desligada' },
            { value: 'always', label: 'Ligada em toda a venda' },
          ]}
        />
        <Field
          label="Vagas da fila para membros do clube (%)"
          name="memberSharePercent"
          type="number"
          min={0}
          max={50}
          step={1}
          value={memberSharePercent}
          onChange={(changeEvent) => setMemberSharePercent(changeEvent.target.value)}
          hint="Parte de cada lote de admissão reservada aos membros, até 50%. Sugestão: 20%. Vaga que os membros não usam vai para a fila geral."
        />
        {Number.isFinite(percent) && percent > MEMBER_SHARE_WARNING_PERCENT ? (
          <p
            role="status"
            className="rounded-xl bg-holofote-claro px-3.5 py-2.5 text-sm text-holofote-escuro sm:col-span-2"
          >
            Acima de {MEMBER_SHARE_WARNING_PERCENT}%, o público geral vai esperar mais na fila.
          </p>
        ) : null}
        <div className="flex flex-col gap-3 sm:col-span-2">
          <FormMessage message={state.message} ok={state.ok} />
          <div>
            <SubmitButton variant="secondary" pendingLabel="Salvando…">
              Salvar fila
            </SubmitButton>
          </div>
        </div>
      </form>
    </Disclosure>
  );
}

const salesWindowKindOptions = [
  { value: 'public', label: 'Venda geral' },
  { value: 'members', label: 'Membros do clube' },
];

const defaultWindowNames: Record<string, string> = {
  public: 'Venda geral',
  members: 'Pré-venda Rolezeiro',
};

export function AddSalesWindowForm({
  reference,
  sessionId,
  timezone,
  ticketTypes,
}: {
  reference: EventReference;
  sessionId: string;
  timezone: string;
  ticketTypes: { id: string; name: string }[];
}) {
  const [state, action] = useActionState(
    createSalesWindow.bind(null, { ...reference, sessionId, timezone }),
    idleResult,
  );
  const [kind, setKind] = useState(state.values?.kind ?? 'members');
  const [name, setName] = useState(state.values?.name ?? defaultWindowNames[kind]!);
  return (
    <Disclosure label="Nova janela de venda">
      <form action={action} className="grid gap-4 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <SelectField
            label="Quem compra"
            name="kind"
            value={kind}
            onChange={(changeEvent) => {
              const nextKind = changeEvent.target.value;
              if (name === defaultWindowNames[kind]) setName(defaultWindowNames[nextKind]!);
              setKind(nextKind);
            }}
            options={salesWindowKindOptions}
          />
        </div>
        <Field
          label="Nome"
          name="name"
          value={name}
          onChange={(changeEvent) => setName(changeEvent.target.value)}
          className="sm:col-span-2"
          required
        />
        <Field
          label="Início"
          name="startsAt"
          type="datetime-local"
          defaultValue={state.values?.startsAt}
          className="sm:col-span-2"
          required
        />
        <Field
          label="Fim"
          name="endsAt"
          type="datetime-local"
          defaultValue={state.values?.endsAt}
          className="sm:col-span-2"
          required
        />
        <fieldset className="flex flex-col gap-2 sm:col-span-3">
          <legend className="mb-1.5 text-sm font-semibold">
            {kind === 'members' ? 'Tipos já cadastrados (opcional)' : 'Tipos de ingresso'}
          </legend>
          {ticketTypes.map((ticketType) => (
            <CheckboxField
              key={ticketType.id}
              id={`janela-${sessionId}-${ticketType.id}`}
              name="ticketTypeIds"
              value={ticketType.id}
              label={ticketType.name}
            />
          ))}
        </fieldset>
        <Field
          label="Limite por pessoa"
          name="maxTicketsPerUser"
          type="number"
          min={1}
          max={100}
          defaultValue={state.values?.maxTicketsPerUser}
        />
        {kind === 'members' ? (
          <>
            <fieldset className="grid gap-4 rounded-xl border border-linha p-4 sm:col-span-4 sm:grid-cols-4">
              <legend className="px-1 text-sm font-semibold">
                Ingresso exclusivo da pré-venda
              </legend>
              <p className="text-xs text-nevoa sm:col-span-4">
                Um tipo vendido só nesta janela forma a cota dos membros, sem tirar do estoque da
                venda geral. Deixe em branco para vender só os tipos marcados acima.
              </p>
              <Field
                label="Nome"
                name="exclusiveName"
                placeholder="Pista · Pré-venda Rolezeiro"
                defaultValue={state.values?.exclusiveName}
                className="sm:col-span-2"
              />
              <Field
                label="Preço (R$)"
                name="exclusivePriceCents"
                inputMode="decimal"
                defaultValue={state.values?.exclusivePriceCents}
              />
              <Field
                label="Quantidade"
                name="exclusiveQuantity"
                type="number"
                min={1}
                defaultValue={state.values?.exclusiveQuantity}
              />
              <div className="sm:col-span-4">
                <CheckboxField
                  id={`janela-${sessionId}-meia`}
                  label="Vender meia-entrada"
                  name="exclusiveHalfPriceEnabled"
                  defaultChecked
                />
              </div>
            </fieldset>
            <p className="rounded-xl bg-camarim px-3.5 py-2.5 text-sm text-grafite-suave sm:col-span-4">
              Só compra quem tem assinatura ativa do Clube Rolezeiro. Cada membro leva até 2 ou 4
              ingressos por evento, conforme o plano, além do limite por pessoa, e todo ingresso sai
              com nome e CPF.
            </p>
          </>
        ) : null}
        <div className="flex flex-col gap-3 sm:col-span-4">
          <FormMessage message={state.message} ok={state.ok} />
          <div>
            <SubmitButton variant="secondary" pendingLabel="Criando…">
              Criar janela
            </SubmitButton>
          </div>
        </div>
      </form>
    </Disclosure>
  );
}
