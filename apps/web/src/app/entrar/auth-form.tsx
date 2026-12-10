'use client';

import { maskCpfInput, maskPhoneInput, signUpFieldPurposes } from '@meurole/brand';
import { useActionState, useState, type ChangeEvent } from 'react';
import { CheckboxField, Field, FormMessage, SubmitButton } from '@/components/form-controls';
import { LegalAcceptanceLabel } from '@/components/legal-links';
import { idleResult } from '@/lib/action-result';
import { signIn, signUp } from './actions';

type Mode = 'signIn' | 'signUp';

function applyMask(mask: (value: string) => string) {
  return (event: ChangeEvent<HTMLInputElement>) => {
    event.target.value = mask(event.target.value);
  };
}

export function AuthForm({
  nextPath,
  submitLabel = 'Entrar',
}: {
  nextPath: string;
  submitLabel?: string;
}) {
  const [mode, setMode] = useState<Mode>('signIn');

  return (
    <div className="flex w-full max-w-md flex-col gap-6">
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
            className={`min-h-11 rounded-lg px-3 py-2 text-sm font-semibold transition-colors sm:min-h-10 ${
              mode === option ? 'bg-cracha text-grafite shadow-sm' : 'text-nevoa hover:text-grafite'
            }`}
          >
            {option === 'signIn' ? 'Entrar' : 'Criar conta'}
          </button>
        ))}
      </div>
      {mode === 'signIn' ? (
        <SignInForm nextPath={nextPath} submitLabel={submitLabel} />
      ) : (
        <SignUpForm nextPath={nextPath} />
      )}
    </div>
  );
}

function SignInForm({ nextPath, submitLabel }: { nextPath: string; submitLabel: string }) {
  const [state, action] = useActionState(signIn, idleResult);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={nextPath} />
      <Field
        label="E-mail"
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={state.values?.email}
        required
      />
      <Field
        label="Senha"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      <FormMessage message={state.message} ok={state.ok} />
      <SubmitButton pendingLabel="Entrando…">{submitLabel}</SubmitButton>
    </form>
  );
}

function SignUpForm({ nextPath }: { nextPath: string }) {
  const [state, action] = useActionState(signUp, idleResult);
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [passwordsVisible, setPasswordsVisible] = useState(false);
  const passwordsDiffer = passwordConfirmation.length > 0 && password !== passwordConfirmation;
  const passwordType = passwordsVisible ? 'text' : 'password';

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={nextPath} />
      <Field
        label="Nome completo"
        name="fullName"
        autoComplete="name"
        defaultValue={state.values?.fullName}
        required
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="CPF"
          name="cpf"
          inputMode="numeric"
          placeholder="000.000.000-00"
          onChange={applyMask(maskCpfInput)}
          defaultValue={state.values?.cpf}
          hint={signUpFieldPurposes.cpf}
          required
        />
        <Field
          label="Celular"
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="(11) 99999-8888"
          onChange={applyMask(maskPhoneInput)}
          defaultValue={state.values?.phone}
          hint={signUpFieldPurposes.phone}
          required
        />
      </div>
      <Field
        label="E-mail"
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={state.values?.email}
        required
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Senha"
          name="password"
          type={passwordType}
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          hint="Pelo menos 8 caracteres, com letras e números."
          required
        />
        <Field
          label="Confirmar senha"
          name="passwordConfirmation"
          type={passwordType}
          minLength={8}
          autoComplete="new-password"
          value={passwordConfirmation}
          onChange={(event) => setPasswordConfirmation(event.target.value)}
          aria-invalid={passwordsDiffer}
          hint={passwordsDiffer ? 'As senhas não conferem.' : undefined}
          required
        />
      </div>
      <button
        type="button"
        onClick={() => setPasswordsVisible((visible) => !visible)}
        className="-my-2 self-start py-2 text-sm font-semibold text-nevoa hover:text-grafite"
      >
        {passwordsVisible ? 'Ocultar senhas' : 'Mostrar senhas'}
      </button>

      <div className="flex flex-col gap-3 rounded-xl border border-linha bg-cracha p-4">
        <CheckboxField
          label={<LegalAcceptanceLabel />}
          name="acceptedLegal"
          defaultChecked={state.values?.acceptedLegal === 'on'}
          required
        />
        <CheckboxField
          label="Novidades e ofertas"
          hint={signUpFieldPurposes.marketing}
          name="marketing"
          defaultChecked={state.values?.marketing === 'on'}
        />
      </div>
      <p className="text-xs text-nevoa">
        Tratamos seus dados conforme a LGPD. Você pode corrigir seus dados e retirar consentimentos
        a qualquer momento em Minha conta.
      </p>

      <FormMessage message={state.message} ok={state.ok} />
      <SubmitButton pendingLabel="Criando conta…">Criar conta</SubmitButton>
    </form>
  );
}
