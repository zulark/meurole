'use client';

import { maskCnpjInput } from '@meurole/brand';
import { useActionState } from 'react';
import { CheckboxField, Field, FormMessage, SubmitButton } from '@/components/form-controls';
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
        defaultValue={state.values?.name}
        required
      />
      <Field
        label="CNPJ"
        name="document"
        placeholder="00.000.000/0000-00"
        autoCapitalize="characters"
        onChange={(event) => {
          event.target.value = maskCnpjInput(event.target.value);
        }}
        defaultValue={state.values?.document}
        hint="Aceita também o formato novo, com letras."
        required
      />
      <Field
        label="Instagram (opcional)"
        name="instagram"
        placeholder="@suaprodutora"
        autoCapitalize="none"
        defaultValue={state.values?.instagram}
        hint="Aparece no perfil público da produtora."
      />
      <CheckboxField
        label="Declaro que posso representar esta empresa."
        hint="Exigido pelos Termos de Uso para vender eventos."
        name="representative"
        required
      />
      <FormMessage message={state.message} />
      <SubmitButton pendingLabel="Criando empresa…">Criar empresa</SubmitButton>
    </form>
  );
}
