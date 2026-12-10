'use client';

import { signUpFieldPurposes } from '@meurole/brand';
import { useActionState } from 'react';
import { CheckboxField, FormMessage, SubmitButton } from '@/components/form-controls';
import { LegalAcceptanceLabel } from '@/components/legal-links';
import { idleResult } from '@/lib/action-result';
import { acceptLegalTerms } from './actions';

export function AcceptanceForm() {
  const [state, action] = useActionState(acceptLegalTerms, idleResult);
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-xl border border-linha bg-camarim p-4">
        <CheckboxField label={<LegalAcceptanceLabel />} name="acceptedLegal" required />
        <CheckboxField
          label="Novidades e ofertas"
          hint={signUpFieldPurposes.marketing}
          name="marketing"
        />
      </div>
      <FormMessage message={state.message} />
      <SubmitButton pendingLabel="Salvando…">Continuar</SubmitButton>
    </form>
  );
}
