'use server';

import { redirect } from 'next/navigation';
import type { ActionResult } from '@/lib/action-result';
import { failureFrom } from '@/lib/api';
import { checkboxOf } from '@/lib/form-values';
import { recordLegalAcceptance } from '@/lib/legal-consents';

export async function acceptLegalTerms(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  if (!checkboxOf(formData, 'acceptedLegal'))
    return {
      ok: false,
      message: 'Para continuar, aceite os Termos de Uso e a Política de Privacidade.',
    };
  try {
    await recordLegalAcceptance(checkboxOf(formData, 'marketing'));
  } catch (error) {
    return failureFrom(error);
  }
  redirect('/');
}
