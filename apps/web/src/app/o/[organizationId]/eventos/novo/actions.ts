'use server';

import { eventCategories, type EventCategory } from '@meurole/contracts';
import { zonedLocalToIso } from '@meurole/brand';
import { redirect } from 'next/navigation';
import type { ActionResult } from '@/lib/action-result';
import { failureFrom, getApi, request } from '@/lib/api';
import { createTicketTypeWithLot } from '@/lib/event-setup';
import {
  basisPointsOf,
  centsOf,
  checkboxOf,
  integerOf,
  optionalTextOf,
  textOf,
} from '@/lib/form-values';

const TIME_ZONE = 'America/Sao_Paulo';

function categoryOf(formData: FormData): EventCategory | undefined {
  const value = optionalTextOf(formData, 'category');
  return eventCategories.find((category) => category === value);
}

export async function createEvent(
  organizationId: string,
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const startsAtLocal = textOf(formData, 'startsAt');
  const priceCents = centsOf(formData, 'priceCents');
  const quantity = integerOf(formData, 'quantity');
  if (!startsAtLocal) return { ok: false, message: 'Informe a data e o horário do evento.' };
  if (priceCents === undefined || quantity === undefined) {
    return { ok: false, message: 'Informe o preço e a quantidade do primeiro lote.' };
  }

  const startsAt = zonedLocalToIso(startsAtLocal, TIME_ZONE);
  if (new Date(startsAt) <= new Date())
    return { ok: false, message: 'A data do evento precisa estar no futuro.' };
  const doorsOpenAtLocal = textOf(formData, 'doorsOpenAt');

  const api = await getApi();
  let eventId: string | null = null;
  try {
    const event = await request(
      api.POST('/v1/organizations/{organizationId}/events', {
        params: { path: { organizationId } },
        body: {
          title: textOf(formData, 'title'),
          description: optionalTextOf(formData, 'description'),
          houseRules: optionalTextOf(formData, 'houseRules'),
          category: categoryOf(formData),
          venueName: textOf(formData, 'venueName'),
          venueAddress: optionalTextOf(formData, 'venueAddress'),
          city: textOf(formData, 'city'),
          state: textOf(formData, 'state'),
          timezone: TIME_ZONE,
          minimumAge: integerOf(formData, 'minimumAge'),
          serviceFeeBasisPoints: basisPointsOf(formData, 'serviceFeePercent') ?? 0,
          refundAutoApprove: checkboxOf(formData, 'refundAutoApprove'),
          refundDeadlineHours: integerOf(formData, 'refundDeadlineHours') ?? null,
          refundRetentionBasisPoints: basisPointsOf(formData, 'refundRetentionPercent') ?? 0,
          refundFeeRefundable: checkboxOf(formData, 'refundFeeRefundable'),
        },
      }),
    );
    eventId = event.id;

    const session = await request(
      api.POST('/v1/organizations/{organizationId}/events/{eventId}/sessions', {
        params: { path: { organizationId, eventId: event.id } },
        body: {
          startsAt,
          ...(doorsOpenAtLocal
            ? { doorsOpenAt: zonedLocalToIso(doorsOpenAtLocal, TIME_ZONE) }
            : {}),
        },
      }),
    );

    await createTicketTypeWithLot(api, organizationId, session, {
      ticketTypeName: textOf(formData, 'ticketTypeName'),
      maxPerOrder: integerOf(formData, 'maxPerOrder') ?? 6,
      halfPriceEnabled: checkboxOf(formData, 'halfPriceEnabled'),
      lotName: '1º lote',
      priceCents,
      quantity,
    });
  } catch (error) {
    const failure = failureFrom(error);
    if (!eventId) return failure;
    return {
      ok: false,
      message: `O evento ficou salvo como rascunho, mas faltou uma etapa: ${failure.message}`,
    };
  }
  redirect(`/o/${organizationId}/eventos/${eventId}`);
}
