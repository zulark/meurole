'use client';

import { useActionState } from 'react';
import { Field, FormMessage, SubmitButton } from '@/components/form-controls';
import { idleResult } from '@/lib/action-result';
import { createOrganization } from './actions';

export function CreateOrganizationForm() {
  const [state, action] = useActionState(createOrganization, idleResult);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field
        label="Nome da empresa"
        name="name"
        placeholder="Ex.: Galpão 9 Produções"
        minLength={2}
        required
      />
      <Field
        label="CNPJ"
        name="document"
        inputMode="numeric"
        hint="Opcional. Só números ou com pontuação."
      />
      <FormMessage message={state.message} />
      <SubmitButton pendingLabel="Criando empresa…">Criar empresa</SubmitButton>
    </form>
  );
}
