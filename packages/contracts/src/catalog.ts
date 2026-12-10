import { z } from 'zod';
import { centsSchema, isoDateTimeSchema } from './common.js';
import { cpfSchema } from './identity.js';

export const eventStatusSchema = z.enum(['draft', 'published', 'canceled']);
export const sessionStatusSchema = z.enum(['scheduled', 'canceled']);
export const queueModeSchema = z.enum(['off', 'always']);
export const ticketTypeStatusSchema = z.enum(['active', 'hidden']);
// members: pré-venda só para quem tem assinatura vigente do Clube Rolezeiro.
export const salesWindowKindSchema = z.enum(['public', 'code', 'list', 'members']);
export const availabilitySchema = z.enum(['available', 'low', 'sold_out', 'not_on_sale']);

export type Availability = z.infer<typeof availabilitySchema>;

type WithoutDefaults<Shape extends z.ZodRawShape> = {
  [Key in keyof Shape]: Shape[Key] extends z.ZodDefault<infer Inner> ? Inner : Shape[Key];
};

// Para os PATCH: o Zod 4 aplica .default() mesmo em campo opcional, e um PATCH parcial
// sobrescreveria com o padrão tudo o que não foi enviado.
function withoutDefaults<Shape extends z.ZodRawShape>(shape: Shape): WithoutDefaults<Shape> {
  return Object.fromEntries(
    Object.entries(shape).map(([key, field]) => [
      key,
      field instanceof z.ZodDefault ? field.unwrap() : field,
    ]),
  ) as WithoutDefaults<Shape>;
}

export const eventCategories = [
  'show',
  'festa',
  'festival',
  'teatro',
  'stand_up',
  'esporte',
  'gastronomia',
  'infantil',
  'congresso',
  'outros',
] as const;
export const eventCategorySchema = z.enum(eventCategories);
export type EventCategory = z.infer<typeof eventCategorySchema>;

const eventFields = {
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(10_000).optional(),
  // Uma norma por linha: vestimenta, horário de entrada, documentos, itens proibidos.
  houseRules: z.string().trim().max(3_000).optional(),
  category: eventCategorySchema.optional(),
  venueName: z.string().trim().min(2).max(160),
  venueAddress: z.string().trim().max(300).optional(),
  city: z.string().trim().min(2).max(100),
  state: z
    .string()
    .trim()
    .length(2)
    .transform((state) => state.toUpperCase()),
  timezone: z.string().default('America/Sao_Paulo'),
  minimumAge: z.number().int().min(0).max(21).optional(),
  requiresNominalTickets: z.boolean().default(false),
  maxTicketsPerCpf: z.number().int().min(1).max(100).optional(),
  serviceFeeBasisPoints: z.number().int().min(0).max(3_000).default(0),
  serviceFeeFixedCents: centsSchema.max(100_000).default(0),
  // Além do arrependimento legal; null = sem política extra.
  refundDeadlineHours: z
    .number()
    .int()
    .min(0)
    .max(24 * 365)
    .nullable()
    .default(null),
  refundRetentionBasisPoints: z.number().int().min(0).max(10_000).default(0),
  refundFeeRefundable: z.boolean().default(false),
  refundAutoApprove: z.boolean().default(true),
};

export const createEventSchema = z.object(eventFields);
export const updateEventSchema = z.object(withoutDefaults(eventFields)).partial();
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;

const sessionFields = {
  startsAt: isoDateTimeSchema,
  endsAt: isoDateTimeSchema.optional(),
  doorsOpenAt: isoDateTimeSchema.optional(),
  queueMode: queueModeSchema.default('off'),
  queueAdmitPerMinute: z.number().int().min(1).max(100_000).default(600),
  halfPriceQuota: z.number().int().min(0).optional(),
  // Fração de cada lote de admissão da fila reservada aos membros do clube (até 50%).
  queueMemberShareBasisPoints: z.number().int().min(0).max(5_000).default(0),
};

function endsAfterStart(period: { startsAt?: string; endsAt?: string }) {
  return !period.startsAt || !period.endsAt || new Date(period.endsAt) > new Date(period.startsAt);
}

export const createSessionSchema = z
  .object(sessionFields)
  .refine(endsAfterStart, { message: 'endsAt deve ser depois de startsAt', path: ['endsAt'] });
export const updateSessionSchema = z
  .object(withoutDefaults(sessionFields))
  .partial()
  .refine(endsAfterStart, { message: 'endsAt deve ser depois de startsAt', path: ['endsAt'] });
export type CreateSessionInput = z.infer<typeof createSessionSchema>;
export type UpdateSessionInput = z.infer<typeof updateSessionSchema>;

const ticketTypeFields = {
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(1_000).optional(),
  maxPerOrder: z.number().int().min(1).max(20).default(6),
  halfPriceEnabled: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
  status: ticketTypeStatusSchema.default('active'),
};

export const createTicketTypeSchema = z.object(ticketTypeFields);
export const updateTicketTypeSchema = z.object(withoutDefaults(ticketTypeFields)).partial();
export type CreateTicketTypeInput = z.infer<typeof createTicketTypeSchema>;
export type UpdateTicketTypeInput = z.infer<typeof updateTicketTypeSchema>;

const lotFields = {
  name: z.string().trim().min(1).max(60),
  priceCents: centsSchema.max(100_000_000),
  halfPriceCents: centsSchema.max(100_000_000).optional(),
  quantity: z.number().int().min(1).max(1_000_000),
  startsAt: isoDateTimeSchema.optional(),
  endsAt: isoDateTimeSchema.optional(),
};

export const createLotSchema = z
  .object(lotFields)
  .refine(endsAfterStart, { message: 'endsAt deve ser depois de startsAt', path: ['endsAt'] });
export const updateLotSchema = z
  .object(lotFields)
  .partial()
  .refine(endsAfterStart, { message: 'endsAt deve ser depois de startsAt', path: ['endsAt'] });
export type CreateLotInput = z.infer<typeof createLotSchema>;
export type UpdateLotInput = z.infer<typeof updateLotSchema>;

const salesWindowFields = {
  kind: salesWindowKindSchema,
  name: z.string().trim().min(2).max(100),
  startsAt: isoDateTimeSchema,
  endsAt: isoDateTimeSchema,
  ticketTypeIds: z.array(z.uuid()).min(1),
  maxTicketsPerUser: z.number().int().min(1).max(100).optional(),
};

export const createSalesWindowSchema = z
  .object(salesWindowFields)
  .refine(endsAfterStart, { message: 'endsAt deve ser depois de startsAt', path: ['endsAt'] });
export const updateSalesWindowSchema = z
  .object(salesWindowFields)
  .omit({ kind: true })
  .partial()
  .refine(endsAfterStart, { message: 'endsAt deve ser depois de startsAt', path: ['endsAt'] });
export type CreateSalesWindowInput = z.infer<typeof createSalesWindowSchema>;
export type UpdateSalesWindowInput = z.infer<typeof updateSalesWindowSchema>;

export const addAccessCodesSchema = z.object({
  codes: z
    .array(
      z.object({
        code: z.string().trim().min(4).max(64),
        maxUses: z.number().int().min(1).max(1_000_000),
      }),
    )
    .min(1)
    .max(1_000),
});
export type AddAccessCodesInput = z.infer<typeof addAccessCodesSchema>;

export const addAccessListEntriesSchema = z.object({
  entries: z
    .array(
      z.union([
        z.object({ cpf: cpfSchema }),
        z.object({ email: z.email().transform((email) => email.toLowerCase()) }),
      ]),
    )
    .min(1)
    .max(10_000),
});
export type AddAccessListEntriesInput = z.infer<typeof addAccessListEntriesSchema>;

export const lotSchema = z.object({
  id: z.uuid(),
  sequence: z.number().int(),
  name: z.string(),
  priceCents: z.number().int(),
  halfPriceCents: z.number().int().nullable(),
  quantity: z.number().int(),
  held: z.number().int(),
  sold: z.number().int(),
  startsAt: z.string().nullable(),
  endsAt: z.string().nullable(),
});

export const ticketTypeSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  maxPerOrder: z.number().int(),
  halfPriceEnabled: z.boolean(),
  sortOrder: z.number().int(),
  status: ticketTypeStatusSchema,
  lots: z.array(lotSchema),
});

export const salesWindowSchema = z.object({
  id: z.uuid(),
  kind: salesWindowKindSchema,
  name: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  maxTicketsPerUser: z.number().int().nullable(),
  ticketTypeIds: z.array(z.uuid()),
  accessCodeCount: z.number().int(),
  accessListCount: z.number().int(),
});

export const sessionSchema = z.object({
  id: z.uuid(),
  startsAt: z.string(),
  endsAt: z.string().nullable(),
  doorsOpenAt: z.string().nullable(),
  status: sessionStatusSchema,
  queueMode: queueModeSchema,
  queueAdmitPerMinute: z.number().int(),
  queueMemberShareBasisPoints: z.number().int(),
  halfPriceQuota: z.number().int().nullable(),
  ticketTypes: z.array(ticketTypeSchema),
  salesWindows: z.array(salesWindowSchema),
});

export const eventSummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  slug: z.string(),
  status: eventStatusSchema,
  venueName: z.string(),
  city: z.string(),
  state: z.string(),
  nextSessionStartsAt: z.string().nullable(),
  createdAt: z.string(),
});

export const eventDetailSchema = eventSummarySchema.extend({
  description: z.string().nullable(),
  houseRules: z.string().nullable(),
  category: z.string().nullable(),
  coverImageUrl: z.string().nullable(),
  bannerImageUrl: z.string().nullable(),
  venueAddress: z.string().nullable(),
  timezone: z.string(),
  minimumAge: z.number().int().nullable(),
  requiresNominalTickets: z.boolean(),
  maxTicketsPerCpf: z.number().int().nullable(),
  serviceFeeBasisPoints: z.number().int(),
  serviceFeeFixedCents: z.number().int(),
  refundDeadlineHours: z.number().int().nullable(),
  refundRetentionBasisPoints: z.number().int(),
  refundFeeRefundable: z.boolean(),
  refundAutoApprove: z.boolean(),
  publishedAt: z.string().nullable(),
  canceledAt: z.string().nullable(),
  sessions: z.array(sessionSchema),
});

export type LotDto = z.infer<typeof lotSchema>;
export type TicketTypeDto = z.infer<typeof ticketTypeSchema>;
export type SalesWindowDto = z.infer<typeof salesWindowSchema>;
export type SessionDto = z.infer<typeof sessionSchema>;
export type EventSummaryDto = z.infer<typeof eventSummarySchema>;
export type EventDetailDto = z.infer<typeof eventDetailSchema>;

export const publicEventsQuerySchema = z.object({
  city: z.string().trim().optional(),
  category: z.string().trim().optional(),
  state: z.string().trim().length(2).optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(['date', 'popular']).default('date'),
  from: isoDateTimeSchema.optional(),
  to: isoDateTimeSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
export type PublicEventsQuery = z.infer<typeof publicEventsQuerySchema>;

export const publicEventSummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  slug: z.string(),
  category: z.string().nullable(),
  coverImageUrl: z.string().nullable(),
  bannerImageUrl: z.string().nullable(),
  venueName: z.string(),
  city: z.string(),
  state: z.string(),
  organizationName: z.string(),
  organizationSlug: z.string(),
  nextSessionStartsAt: z.string().nullable(),
  minPriceCents: z.number().int().nullable(),
  soldOut: z.boolean(),
});

export const publicTicketTypeSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  maxPerOrder: z.number().int(),
  halfPriceEnabled: z.boolean(),
  currentLot: z
    .object({
      id: z.uuid(),
      name: z.string(),
      priceCents: z.number().int(),
      halfPriceCents: z.number().int().nullable(),
    })
    .nullable(),
  availability: availabilitySchema,
});

export const publicSalesWindowSchema = z.object({
  id: z.uuid(),
  kind: salesWindowKindSchema,
  name: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  ticketTypeIds: z.array(z.uuid()),
});

export const publicSessionSchema = z.object({
  id: z.uuid(),
  startsAt: z.string(),
  endsAt: z.string().nullable(),
  doorsOpenAt: z.string().nullable(),
  status: sessionStatusSchema,
  queueMode: queueModeSchema,
  // Em basis points: fração da fila reservada aos membros do clube (0 = sem prioridade).
  memberQueueShare: z.number().int(),
  ticketTypes: z.array(publicTicketTypeSchema),
  salesWindows: z.array(publicSalesWindowSchema),
});

export const publicEventDetailSchema = publicEventSummarySchema.extend({
  description: z.string().nullable(),
  houseRules: z.string().nullable(),
  venueAddress: z.string().nullable(),
  timezone: z.string(),
  minimumAge: z.number().int().nullable(),
  requiresNominalTickets: z.boolean(),
  maxTicketsPerCpf: z.number().int().nullable(),
  serviceFeeBasisPoints: z.number().int(),
  serviceFeeFixedCents: z.number().int(),
  refundDeadlineHours: z.number().int().nullable(),
  refundRetentionBasisPoints: z.number().int(),
  refundFeeRefundable: z.boolean(),
  sessions: z.array(publicSessionSchema),
});

// Endereço público do evento: UUID (links antigos) ou slug.
export const eventReferenceSchema = z.union([z.uuid(), z.string().regex(/^[a-z0-9-]{1,80}$/)]);

export const publicOrganizerSchema = z.object({
  name: z.string(),
  slug: z.string(),
  instagramHandle: z.string().nullable(),
  upcomingEventCount: z.number().int(),
  events: z.array(publicEventSummarySchema),
});
export type PublicOrganizerDto = z.infer<typeof publicOrganizerSchema>;

export type PublicEventSummaryDto = z.infer<typeof publicEventSummarySchema>;
export type PublicEventDetailDto = z.infer<typeof publicEventDetailSchema>;
export type PublicTicketTypeDto = z.infer<typeof publicTicketTypeSchema>;

export const catalogCitySchema = z.object({
  city: z.string(),
  state: z.string(),
  eventCount: z.number().int(),
});
export type CatalogCityDto = z.infer<typeof catalogCitySchema>;

export const catalogDaysQuerySchema = publicEventsQuerySchema.pick({
  city: true,
  state: true,
  category: true,
  from: true,
  to: true,
});
export type CatalogDaysQuery = z.infer<typeof catalogDaysQuerySchema>;

// Dia no fuso do evento (YYYY-MM-DD) e quantos eventos têm sessão nele.
export const catalogDaySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  eventCount: z.number().int(),
});
export type CatalogDayDto = z.infer<typeof catalogDaySchema>;

export const suggestionsQuerySchema = publicEventsQuerySchema.pick({ city: true, state: true });
export type SuggestionsQuery = z.infer<typeof suggestionsQuerySchema>;

export const coverImageTypes = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const COVER_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
