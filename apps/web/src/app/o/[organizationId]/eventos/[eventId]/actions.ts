'use server';

import { refresh, updateTag } from 'next/cache';
import { CATALOG_CACHE_TAG } from '@/lib/catalog-cache';
import type { ActionResult } from '@/lib/action-result';
import { failureFrom, getApi, request } from '@/lib/api';
import { putBinary } from '@/lib/api-upload';
import { createTicketTypeWithLot } from '@/lib/event-setup';
import { centsOf, checkboxOf, integerOf, textOf } from '@/lib/form-values';

interface EventReference {
  organizationId: string;
  eventId: string;
}

export async function publishEvent({
  organizationId,
  eventId,
}: EventReference): Promise<ActionResult> {
  try {
    const api = await getApi();
    await request(
      api.POST('/v1/organizations/{organizationId}/events/{eventId}/publish', {
        params: { path: { organizationId, eventId } },
      }),
    );
  } catch (error) {
    return failureFrom(error);
  }
  updateTag(CATALOG_CACHE_TAG);
  refresh();
  return { ok: true, message: 'Evento publicado. Ele já aparece no site.' };
}

export async function cancelEvent({
  organizationId,
  eventId,
}: EventReference): Promise<ActionResult> {
  try {
    const api = await getApi();
    await request(
      api.POST('/v1/organizations/{organizationId}/events/{eventId}/cancel', {
        params: { path: { organizationId, eventId } },
      }),
    );
  } catch (error) {
    return failureFrom(error);
  }
  updateTag(CATALOG_CACHE_TAG);
  refresh();
  return {
    ok: true,
    message: 'Evento cancelado. Os reembolsos dos pedidos pagos foram iniciados.',
  };
}

export async function addTicketType(
  reference: EventReference & { sessionId: string },
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const priceCents = centsOf(formData, 'priceCents');
  const quantity = integerOf(formData, 'quantity');
  if (priceCents === undefined || quantity === undefined) {
    return { ok: false, message: 'Informe o preço e a quantidade.' };
  }
  try {
    const api = await getApi();
    const event = await request(
      api.GET('/v1/organizations/{organizationId}/events/{eventId}', {
        params: { path: { organizationId: reference.organizationId, eventId: reference.eventId } },
      }),
    );
    const session = event.sessions.find((candidate) => candidate.id === reference.sessionId);
    if (!session) return { ok: false, message: 'Sessão não encontrada.' };
    await createTicketTypeWithLot(api, reference.organizationId, session, {
      ticketTypeName: textOf(formData, 'ticketTypeName'),
      maxPerOrder: integerOf(formData, 'maxPerOrder') ?? 6,
      halfPriceEnabled: checkboxOf(formData, 'halfPriceEnabled'),
      lotName: '1º lote',
      priceCents,
      quantity,
    });
  } catch (error) {
    return failureFrom(error);
  }
  updateTag(CATALOG_CACHE_TAG);
  refresh();
  return { ok: true, message: 'Tipo de ingresso criado e incluído na venda geral.' };
}

export async function addLot(
  reference: EventReference & { ticketTypeId: string; halfPriceEnabled: boolean },
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const priceCents = centsOf(formData, 'priceCents');
  const quantity = integerOf(formData, 'quantity');
  if (priceCents === undefined || quantity === undefined) {
    return { ok: false, message: 'Informe o preço e a quantidade.' };
  }
  try {
    const api = await getApi();
    await request(
      api.POST('/v1/organizations/{organizationId}/ticket-types/{ticketTypeId}/lots', {
        params: {
          path: { organizationId: reference.organizationId, ticketTypeId: reference.ticketTypeId },
        },
        body: {
          name: textOf(formData, 'lotName'),
          priceCents,
          quantity,
          ...(reference.halfPriceEnabled ? { halfPriceCents: Math.round(priceCents / 2) } : {}),
        },
      }),
    );
  } catch (error) {
    return failureFrom(error);
  }
  updateTag(CATALOG_CACHE_TAG);
  refresh();
  return { ok: true, message: 'Lote criado. Ele entra à venda quando o anterior esgotar.' };
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

type EventArt = 'cover' | 'banner';

const artNames: Record<EventArt, string> = { cover: 'Flier', banner: 'Banner' };

async function uploadEventArt(
  art: EventArt,
  { organizationId, eventId }: EventReference,
  formData: FormData,
): Promise<ActionResult> {
  const file = formData.get('image');
  if (!(file instanceof File) || file.size === 0)
    return { ok: false, message: 'Escolha uma imagem.' };
  if (!IMAGE_TYPES.includes(file.type))
    return { ok: false, message: 'Use uma imagem JPG, PNG ou WebP.' };
  if (file.size > IMAGE_MAX_BYTES) return { ok: false, message: 'A imagem passa de 5 MB.' };
  try {
    await putBinary(`/v1/organizations/${organizationId}/events/${eventId}/${art}`, file);
  } catch (error) {
    return failureFrom(error);
  }
  updateTag(CATALOG_CACHE_TAG);
  refresh();
  return { ok: true, message: `${artNames[art]} atualizado.` };
}

async function removeEventArt(
  art: EventArt,
  { organizationId, eventId }: EventReference,
): Promise<ActionResult> {
  try {
    const api = await getApi();
    const params = { params: { path: { organizationId, eventId } } };
    await request(
      art === 'cover'
        ? api.DELETE('/v1/organizations/{organizationId}/events/{eventId}/cover', params)
        : api.DELETE('/v1/organizations/{organizationId}/events/{eventId}/banner', params),
    );
  } catch (error) {
    return failureFrom(error);
  }
  updateTag(CATALOG_CACHE_TAG);
  refresh();
  return { ok: true, message: `${artNames[art]} removido.` };
}

export async function uploadCover(
  reference: EventReference,
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return uploadEventArt('cover', reference, formData);
}

export async function removeCover(reference: EventReference): Promise<ActionResult> {
  return removeEventArt('cover', reference);
}

export async function uploadBanner(
  reference: EventReference,
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return uploadEventArt('banner', reference, formData);
}

export async function removeBanner(reference: EventReference): Promise<ActionResult> {
  return removeEventArt('banner', reference);
}

export async function updateHouseRules(
  { organizationId, eventId }: EventReference,
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const houseRules = textOf(formData, 'houseRules');
  if (houseRules.length > 3_000)
    return { ok: false, message: 'As normas passam de 3.000 caracteres.', values: { houseRules } };
  try {
    const api = await getApi();
    await request(
      api.PATCH('/v1/organizations/{organizationId}/events/{eventId}', {
        params: { path: { organizationId, eventId } },
        body: { houseRules },
      }),
    );
  } catch (error) {
    return { ...failureFrom(error), values: { houseRules } };
  }
  updateTag(CATALOG_CACHE_TAG);
  refresh();
  return { ok: true, message: 'Normas da casa salvas.' };
}
