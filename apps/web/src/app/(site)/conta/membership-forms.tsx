'use client';

import { useActionState } from 'react';
import { FormMessage, SubmitButton } from '@/components/form-controls';
import { idleResult } from '@/lib/action-result';
import { openMembershipPortal, withdrawMembership } from './actions';

export function MembershipPortalForm() {
  const [state, action] = useActionState(openMembershipPortal, idleResult);
  return (
    <form action={action} className="flex flex-col gap-3">
      <div>
        <SubmitButton variant="secondary" pendingLabel="Abrindo…">
          Gerenciar assinatura
        </SubmitButton>
      </div>
      <FormMessage message={state.message} ok={state.ok} />
    </form>
  );
}

export function MembershipWithdrawalForm() {
  const [state, action] = useActionState(withdrawMembership, idleResult);
  if (state.ok) return <FormMessage message={state.message} ok />;
  return (
    <form action={action} className="flex flex-col gap-3">
      <FormMessage message={state.message} />
      <div>
        <SubmitButton variant="danger" pendingLabel="Cancelando…">
          Confirmar cancelamento
        </SubmitButton>
      </div>
    </form>
  );
}
