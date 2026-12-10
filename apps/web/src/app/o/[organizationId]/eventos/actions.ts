'use server';

import { instagramHandleSchema } from '@meurole/contracts';
import { refresh, updateTag } from 'next/cache';
import { CATALOG_CACHE_TAG } from '@/lib/catalog-cache';
import type { ActionResult } from '@/lib/action-result';
import { failureFrom, getApi, request } from '@/lib/api';
import { textOf } from '@/lib/form-values';

export async function updateInstagram(
  organizationId: string,
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const instagram = textOf(formData, 'instagram');
  const parsed = instagram ? instagramHandleSchema.safeParse(instagram) : null;
  if (parsed && !parsed.success)
    return {
      ok: false,
      message: 'Perfil do Instagram inválido. Use só o @ da conta.',
      values: { instagram },
    };
  try {
    const api = await getApi();
    await request(
      api.PATCH('/v1/organizations/{organizationId}', {
        params: { path: { organizationId } },
        body: { instagramHandle: parsed?.data ?? null },
      }),
    );
  } catch (error) {
    return { ...failureFrom(error), values: { instagram } };
  }
  updateTag(CATALOG_CACHE_TAG);
  refresh();
  return { ok: true, message: parsed ? 'Instagram salvo.' : 'Instagram removido.' };
}
