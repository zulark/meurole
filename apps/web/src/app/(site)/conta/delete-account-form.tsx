'use client';

import { useActionState } from 'react';
import { Field, FormMessage, SubmitButton } from '@/components/form-controls';
import { idleResult } from '@/lib/action-result';
import { deleteAccount } from './actions';

export function DeleteAccountForm({ email }: { email: string }) {
  const [state, action] = useActionState(deleteAccount, idleResult);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field
        label="Digite seu e-mail para confirmar"
        name="confirmEmail"
        type="email"
        placeholder={email}
        autoComplete="off"
        required
      />
      <FormMessage message={state.message} />
      <div>
        <SubmitButton pendingLabel="Excluindo…" variant="danger">
          Excluir minha conta
        </SubmitButton>
      </div>
    </form>
  );
}
