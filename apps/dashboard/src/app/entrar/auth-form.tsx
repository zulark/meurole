'use client';

import { useActionState, useState } from 'react';
import { Field, FormMessage, SubmitButton } from '@/components/form-controls';
import { idleResult } from '@/lib/action-result';
import { signIn, signUp } from './actions';

type Mode = 'signIn' | 'signUp';

export function AuthForm() {
  const [mode, setMode] = useState<Mode>('signIn');
  const [signInState, signInAction] = useActionState(signIn, idleResult);
  const [signUpState, signUpAction] = useActionState(signUp, idleResult);
  const state = mode === 'signIn' ? signInState : signUpState;

  return (
    <div className="flex w-full max-w-sm flex-col gap-6">
      <div
        role="tablist"
        aria-label="Acesso"
        className="grid grid-cols-2 gap-1 rounded-xl bg-areia p-1"
      >
        {(['signIn', 'signUp'] as const).map((option) => (
          <button
            key={option}
            type="button"
            role="tab"
            aria-selected={mode === option}
            onClick={() => setMode(option)}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
              mode === option ? 'bg-cracha text-grafite shadow-sm' : 'text-nevoa hover:text-grafite'
            }`}
          >
            {option === 'signIn' ? 'Entrar' : 'Criar conta'}
          </button>
        ))}
      </div>

      <form
        key={mode}
        action={mode === 'signIn' ? signInAction : signUpAction}
        className="flex flex-col gap-4"
      >
        {mode === 'signUp' ? (
          <Field label="Nome completo" name="fullName" autoComplete="name" required />
        ) : null}
        <Field label="E-mail" name="email" type="email" autoComplete="email" required />
        <Field
          label="Senha"
          name="password"
          type="password"
          minLength={8}
          autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
          hint={mode === 'signUp' ? 'Pelo menos 8 caracteres.' : undefined}
          required
        />
        <FormMessage message={state.message} ok={state.ok} />
        <SubmitButton pendingLabel={mode === 'signIn' ? 'Entrando…' : 'Criando conta…'}>
          {mode === 'signIn' ? 'Entrar no painel' : 'Criar conta'}
        </SubmitButton>
      </form>
    </div>
  );
}
