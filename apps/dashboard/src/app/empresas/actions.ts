'use server';

import { redirect } from 'next/navigation';
import type { ActionResult } from '@/lib/action-result';
import { failureFrom, getApi, request } from '@/lib/api';

export async function createOrganization(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const name = String(formData.get('name') ?? '').trim();
  const document = String(formData.get('document') ?? '').trim();
  let organizationId: string;
  try {
    const api = await getApi();
    const organization = await request(
      api.POST('/v1/organizations', { body: { name, ...(document ? { document } : {}) } }),
    );
    organizationId = organization.id;
  } catch (error) {
    return failureFrom(error);
  }
  redirect(`/o/${organizationId}/eventos`);
}
