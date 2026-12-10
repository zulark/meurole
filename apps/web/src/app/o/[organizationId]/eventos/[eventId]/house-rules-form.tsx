'use client';

import { useActionState } from 'react';
import { FormMessage, SubmitButton, TextAreaField } from '@/components/form-controls';
import { HOUSE_RULES_PLACEHOLDER } from '@/lib/house-rules';
import { idleResult } from '@/lib/action-result';
import { updateHouseRules } from './actions';

export function HouseRulesForm({
  reference,
  houseRules,
}: {
  reference: { organizationId: string; eventId: string };
  houseRules: string | null;
}) {
  const [state, action] = useActionState(updateHouseRules.bind(null, reference), idleResult);
  return (
    <form
      action={action}
      className="flex flex-col gap-3 rounded-cracha border border-linha bg-cracha p-5"
    >
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-xl font-extrabold tracking-apertado">Normas da casa</h2>
        <p className="text-sm text-nevoa">
          Aparecem em “Antes de ir”, na página do evento. Vestimenta, horário de entrada,
          documentos, itens proibidos.
        </p>
      </div>
      <TextAreaField
        label="Uma norma por linha"
        name="houseRules"
        rows={6}
        maxLength={3000}
        defaultValue={state.values?.houseRules ?? houseRules ?? ''}
        placeholder={HOUSE_RULES_PLACEHOLDER}
      />
      <FormMessage message={state.message} ok={state.ok} />
      <div>
        <SubmitButton pendingLabel="Salvando…">Salvar normas</SubmitButton>
      </div>
    </form>
  );
}
