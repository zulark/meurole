'use client';

import {
  eventCategoryLabels,
  formatCents,
  formatSessionDate,
  zonedLocalToIso,
} from '@meurole/brand';
import { eventCategories } from '@meurole/contracts';
import { useActionState, useState, type ReactNode } from 'react';
import { BigDate } from '@/components/big-date';
import {
  SelectField,
  CheckboxField,
  Field,
  FormMessage,
  SubmitButton,
  TextAreaField,
} from '@/components/form-controls';
import { idleResult } from '@/lib/action-result';
import { HOUSE_RULES_PLACEHOLDER } from '@/lib/house-rules';
import { createEvent } from './actions';

function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-4 rounded-cracha border border-linha bg-cracha p-4 sm:p-6">
      <legend className="sr-only">{title}</legend>
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-xl font-extrabold tracking-apertado">{title}</h2>
        <p className="text-sm text-nevoa">{description}</p>
      </div>
      {children}
    </fieldset>
  );
}

function priceFromInput(value: string): number | null {
  const normalized = value.includes(',') ? value.replace(/\./g, '').replace(',', '.') : value;
  const reais = Number(normalized);
  return value && Number.isFinite(reais) ? Math.round(reais * 100) : null;
}

export function NewEventForm({ organizationId }: { organizationId: string }) {
  const [state, action] = useActionState(createEvent.bind(null, organizationId), idleResult);
  const [title, setTitle] = useState('');
  const [venueName, setVenueName] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [ticketTypeName, setTicketTypeName] = useState('Pista');
  const [price, setPrice] = useState('');

  const previewStartsAt = startsAt ? zonedLocalToIso(startsAt) : null;
  const previewPriceCents = priceFromInput(price);

  return (
    <form action={action} className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-1 basis-xl flex-col gap-6">
        <FormSection title="Evento" description="O que o comprador vê primeiro.">
          <Field
            label="Nome do evento"
            name="title"
            minLength={3}
            required
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Categoria"
              name="category"
              placeholder="Escolha"
              options={eventCategories.map((category) => ({
                value: category,
                label: eventCategoryLabels[category] ?? category,
              }))}
            />
            <Field
              label="Idade mínima"
              name="minimumAge"
              type="number"
              min={0}
              max={21}
              hint="Deixe vazio se for livre."
            />
          </div>
          <TextAreaField label="Descrição" name="description" />
          <TextAreaField
            label="Normas da casa"
            name="houseRules"
            rows={5}
            placeholder={HOUSE_RULES_PLACEHOLDER}
          />
        </FormSection>

        <FormSection title="Local e data" description="Horários no fuso de Brasília.">
          <Field
            label="Local"
            name="venueName"
            placeholder="Ex.: Galpão 9"
            required
            value={venueName}
            onChange={(event) => setVenueName(event.target.value)}
          />
          <Field label="Endereço" name="venueAddress" />
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Cidade" name="city" className="sm:col-span-2" required />
            <Field label="UF" name="state" minLength={2} maxLength={2} placeholder="PR" required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Início"
              name="startsAt"
              type="datetime-local"
              required
              value={startsAt}
              onChange={(event) => setStartsAt(event.target.value)}
            />
            <Field label="Abertura dos portões" name="doorsOpenAt" type="datetime-local" />
          </div>
        </FormSection>

        <FormSection
          title="Ingresso e primeiro lote"
          description="Outros tipos e lotes podem ser criados depois."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Tipo de ingresso"
              name="ticketTypeName"
              required
              value={ticketTypeName}
              onChange={(event) => setTicketTypeName(event.target.value)}
            />
            <Field
              label="Máximo por pedido"
              name="maxPerOrder"
              type="number"
              min={1}
              max={20}
              defaultValue={6}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Preço (R$)"
              name="priceCents"
              inputMode="decimal"
              placeholder="80,00"
              required
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
            <Field label="Quantidade" name="quantity" type="number" min={1} required />
          </div>
          <CheckboxField
            label="Vender meia-entrada"
            name="halfPriceEnabled"
            defaultChecked
            hint="Metade do preço, conforme a lei."
          />
        </FormSection>

        <FormSection
          title="Taxa e reembolso"
          description="O arrependimento de 7 dias (CDC) vale sempre; aqui entra a sua política extra."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Taxa de serviço (%)"
              name="serviceFeePercent"
              inputMode="decimal"
              defaultValue="10"
            />
            <Field
              label="Prazo para reembolso (horas antes)"
              name="refundDeadlineHours"
              type="number"
              min={0}
              hint="Vazio = só o arrependimento legal."
            />
          </div>
          <Field
            label="Retenção no reembolso (%)"
            name="refundRetentionPercent"
            inputMode="decimal"
            defaultValue="0"
          />
          <CheckboxField
            label="Aprovar reembolsos automaticamente"
            name="refundAutoApprove"
            defaultChecked
            hint="Desmarque para revisar cada pedido no painel."
          />
          <CheckboxField
            label="Devolver a taxa de serviço no reembolso"
            name="refundFeeRefundable"
          />
        </FormSection>

        <FormMessage message={state.message} />
        <div>
          <SubmitButton pendingLabel="Salvando evento…">Salvar rascunho</SubmitButton>
        </div>
      </div>

      <aside
        aria-label="Prévia da credencial"
        className="mx-auto flex w-full max-w-72 flex-col items-center lg:sticky lg:top-8 lg:mx-0"
      >
        <div className="h-14 w-7 bg-holofote" aria-hidden="true" />
        <div className="-mt-1.5 flex w-full flex-col overflow-hidden rounded-cracha bg-cracha shadow-cordao">
          <div className="flex justify-center pt-3">
            <span
              className="h-2.5 w-11 rounded-full border-2 border-grafite bg-areia"
              aria-hidden="true"
            />
          </div>
          <div className="flex items-start justify-between gap-3 px-4 pt-3 pb-4">
            <div className="flex min-w-0 flex-col gap-1">
              <span className="font-display text-xl leading-none font-extrabold tracking-apertado break-words">
                {title || 'Nome do evento'}
              </span>
              <span className="text-xs text-nevoa">
                {venueName || 'Local'}
                {previewStartsAt ? ` · ${formatSessionDate(previewStartsAt)}` : ''}
              </span>
            </div>
            <BigDate isoDate={previewStartsAt} className="text-xl" />
          </div>
          <div className="flex items-center justify-between bg-holofote px-4 py-2.5 font-mono text-xs font-semibold text-tinta">
            <span className="truncate">ACESSO · {(ticketTypeName || 'Pista').toUpperCase()}</span>
            <span>{previewPriceCents !== null ? formatCents(previewPriceCents) : 'R$ --'}</span>
          </div>
        </div>
        <p className="mt-3 text-center text-xs text-nevoa">
          Prévia de como o ingresso aparece no site.
        </p>
      </aside>
    </form>
  );
}
