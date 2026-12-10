'use server';

import { instagramHandleSchema, isValidCnpj } from '@meurole/contracts';
import { redirect } from 'next/navigation';
import type { ActionResult } from '@/lib/action-result';
import { failureFrom, getApi, request } from '@/lib/api';
import { checkboxOf, textOf } from '@/lib/form-values';

export async function createOrganization(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const name = textOf(formData, 'name');
  const document = textOf(formData, 'document');
  const instagram = textOf(formData, 'instagram');
  const values = { name, document, instagram };
  const instagramHandle = instagram ? instagramHandleSchema.safeParse(instagram) : null;
  if (instagramHandle && !instagramHandle.success)
    return { ok: false, message: 'Perfil do Instagram inválido. Use só o @ da conta.', values };

  if (name.length < 2) return { ok: false, message: 'Informe o nome da empresa.', values };
  if (!isValidCnpj(document))
    return { ok: false, message: 'CNPJ inválido. Confira os caracteres.', values };
  if (!checkboxOf(formData, 'representative'))
    return {
      ok: false,
      message: 'Confirme que você pode representar a empresa.',
      values,
    };

  let organizationId: string;
  try {
    const api = await getApi();
    const organization = await request(
      api.POST('/v1/organizations', {
        body: { name, document, instagramHandle: instagramHandle?.data ?? null },
      }),
    );
    organizationId = organization.id;
  } catch (error) {
    return { ...failureFrom(error), values };
  }
  redirect(`/o/${organizationId}/eventos`);
}
