'use server';

import { zonedLocalToIso } from '@meurole/brand';
import { refresh, updateTag } from 'next/cache';
import { CATALOG_CACHE_TAG } from '@/lib/catalog-cache';
import type { ActionResult } from '@/lib/action-result';
import { failureFrom, getApi, request } from '@/lib/api';
import { putBinary } from '@/lib/api-upload';
import { createTicketTypeAndLot, createTicketTypeWithLot } from '@/lib/event-setup';
import {
  basisPointsOf,
  centsOf,
  checkboxOf,
  integerOf,
  optionalTextOf,
  textOf,
} from '@/lib/form-values';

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
  const salesWindowId = optionalTextOf(formData, 'salesWindowId');
  let salesWindowName: string | undefined;
  try {
    const api = await getApi();
    const event = await request(
      api.GET('/v1/organizations/{organizationId}/events/{eventId}', {
        params: { path: { organizationId: reference.organizationId, eventId: reference.eventId } },
      }),
    );
    const session = event.sessions.find((candidate) => candidate.id === reference.sessionId);
    if (!session) return { ok: false, message: 'Sessão não encontrada.' };
    salesWindowName = session.salesWindows.find(
      (salesWindow) => salesWindow.id === salesWindowId,
    )?.name;
    await createTicketTypeWithLot(api, reference.organizationId, session, {
      ticketTypeName: textOf(formData, 'ticketTypeName'),
      maxPerOrder: integerOf(formData, 'maxPerOrder') ?? 6,
      halfPriceEnabled: checkboxOf(formData, 'halfPriceEnabled'),
      lotName: '1º lote',
      priceCents,
      quantity,
      salesWindowId,
    });
  } catch (error) {
    return failureFrom(error);
  }
  updateTag(CATALOG_CACHE_TAG);
  refresh();
  return {
    ok: true,
    message: salesWindowName
      ? `Tipo de ingresso criado e incluído só em "${salesWindowName}".`
      : 'Tipo de ingresso criado e incluído na venda geral.',
  };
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

export async function updateSessionQueue(
  reference: EventReference & { sessionId: string },
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const queueMode = textOf(formData, 'queueMode') === 'always' ? 'always' : 'off';
  const memberShare = basisPointsOf(formData, 'memberSharePercent') ?? 0;
  const values = { queueMode, memberSharePercent: textOf(formData, 'memberSharePercent') };
  if (memberShare < 0 || memberShare > 5_000)
    return { ok: false, message: 'A fatia de membros vai de 0% a 50%.', values };
  try {
    const api = await getApi();
    await request(
      api.PATCH('/v1/organizations/{organizationId}/sessions/{sessionId}', {
        params: {
          path: { organizationId: reference.organizationId, sessionId: reference.sessionId },
        },
        body: { queueMode, queueMemberShareBasisPoints: memberShare },
      }),
    );
  } catch (error) {
    return { ...failureFrom(error), values };
  }
  updateTag(CATALOG_CACHE_TAG);
  refresh();
  return { ok: true, message: 'Fila da sessão salva.' };
}

export async function createSalesWindow(
  reference: EventReference & { sessionId: string; timezone: string },
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const kind = textOf(formData, 'kind') === 'members' ? 'members' : 'public';
  const name = textOf(formData, 'name');
  const startsAtLocal = textOf(formData, 'startsAt');
  const endsAtLocal = textOf(formData, 'endsAt');
  const ticketTypeIds = formData.getAll('ticketTypeIds').map(String);
  const maxTicketsPerUser = integerOf(formData, 'maxTicketsPerUser');
  // Ingresso exclusivo da pré-venda: a cota dos membros não sai do estoque da venda geral.
  const exclusiveName = kind === 'members' ? textOf(formData, 'exclusiveName') : '';
  const exclusivePriceCents = centsOf(formData, 'exclusivePriceCents');
  const exclusiveQuantity = integerOf(formData, 'exclusiveQuantity');
  const values = {
    kind,
    name,
    startsAt: startsAtLocal,
    endsAt: endsAtLocal,
    maxTicketsPerUser: textOf(formData, 'maxTicketsPerUser'),
    exclusiveName,
    exclusivePriceCents: textOf(formData, 'exclusivePriceCents'),
    exclusiveQuantity: textOf(formData, 'exclusiveQuantity'),
  };

  if (!startsAtLocal || !endsAtLocal)
    return { ok: false, message: 'Informe o início e o fim da janela.', values };
  const startsAt = zonedLocalToIso(startsAtLocal, reference.timezone);
  const endsAt = zonedLocalToIso(endsAtLocal, reference.timezone);
  if (new Date(endsAt) <= new Date(startsAt))
    return { ok: false, message: 'O fim da janela precisa ser depois do início.', values };
  if (exclusiveName && (exclusivePriceCents === undefined || exclusiveQuantity === undefined))
    return {
      ok: false,
      message: 'Informe o preço e a quantidade do ingresso exclusivo.',
      values,
    };
  if (ticketTypeIds.length === 0 && !exclusiveName)
    return { ok: false, message: 'Escolha ao menos um tipo de ingresso.', values };

  try {
    const api = await getApi();
    if (exclusiveName) {
      const exclusiveType = await createTicketTypeAndLot(
        api,
        reference.organizationId,
        reference.sessionId,
        {
          ticketTypeName: exclusiveName,
          maxPerOrder: 4,
          halfPriceEnabled: checkboxOf(formData, 'exclusiveHalfPriceEnabled'),
          lotName: '1º lote',
          priceCents: exclusivePriceCents!,
          quantity: exclusiveQuantity!,
        },
      );
      ticketTypeIds.push(exclusiveType.id);
    }
    await request(
      api.POST('/v1/organizations/{organizationId}/sessions/{sessionId}/sales-windows', {
        params: {
          path: { organizationId: reference.organizationId, sessionId: reference.sessionId },
        },
        body: {
          kind,
          name,
          startsAt,
          endsAt,
          ticketTypeIds,
          ...(maxTicketsPerUser ? { maxTicketsPerUser } : {}),
        },
      }),
    );
  } catch (error) {
    return { ...failureFrom(error), values };
  }
  updateTag(CATALOG_CACHE_TAG);
  refresh();
  return {
    ok: true,
    message:
      kind === 'members'
        ? 'Pré-venda Rolezeiro criada. Ela aparece na página do evento com data e horário.'
        : 'Janela de venda criada.',
  };
}
