'use client';

import { maskCpfInput, maskPhoneInput, signUpFieldPurposes } from '@meurole/brand';
import { useActionState } from 'react';
import { Field, FormMessage, SubmitButton } from '@/components/form-controls';
import { idleResult } from '@/lib/action-result';
import { updateProfile } from './actions';

interface ProfileFormProps {
  email: string;
  fullName: string;
  phone: string;
  cpfMasked: string | null;
}

export function ProfileForm({ email, fullName, phone, cpfMasked }: ProfileFormProps) {
  const [state, action] = useActionState(updateProfile, idleResult);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field
        label="Nome completo"
        name="fullName"
        autoComplete="name"
        defaultValue={state.values?.fullName ?? fullName}
        required
      />
      <Field label="E-mail" name="email" defaultValue={email} disabled />
      <div className="grid gap-4 sm:grid-cols-2">
        {cpfMasked ? (
          <Field
            label="CPF"
            name="cpfMasked"
            defaultValue={cpfMasked}
            hint="Para corrigir o CPF, fale com o encarregado de dados."
            disabled
          />
        ) : (
          <Field
            label="CPF"
            name="cpf"
            inputMode="numeric"
            placeholder="000.000.000-00"
            onChange={(event) => {
              event.target.value = maskCpfInput(event.target.value);
            }}
            defaultValue={state.values?.cpf}
            hint={signUpFieldPurposes.cpf}
          />
        )}
        <Field
          label="Celular"
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="(11) 99999-8888"
          onChange={(event) => {
            event.target.value = maskPhoneInput(event.target.value);
          }}
          defaultValue={state.values?.phone ?? phone}
          hint={signUpFieldPurposes.phone}
          required
        />
      </div>
      <FormMessage message={state.message} ok={state.ok} />
      <div>
        <SubmitButton pendingLabel="Salvando…">Salvar dados</SubmitButton>
      </div>
    </form>
  );
}
