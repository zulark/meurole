import { z } from 'zod';
import { consentRecordSchema } from './legal.js';
import { organizationRoleSchema } from './organizations.js';
import { refundSchema } from './refunds.js';
import { orderSchema, ticketSchema } from './sales.js';

// Portabilidade (LGPD, art. 18, V): tudo o que a plataforma guarda sobre a pessoa, num arquivo só.
export const dataExportSchema = z.object({
  generatedAt: z.string(),
  account: z.object({
    id: z.uuid(),
    email: z.string(),
    fullName: z.string().nullable(),
    cpf: z.string().nullable(),
    phone: z.string().nullable(),
    birthDate: z.string().nullable(),
    createdAt: z.string(),
  }),
  consents: consentRecordSchema.array(),
  organizations: z
    .object({ id: z.uuid(), name: z.string(), role: organizationRoleSchema, joinedAt: z.string() })
    .array(),
  favorites: z.array(z.object({ eventId: z.uuid(), title: z.string(), savedAt: z.string() })),
  orders: orderSchema.array(),
  tickets: ticketSchema.array(),
  refunds: refundSchema.array(),
});

export type DataExport = z.infer<typeof dataExportSchema>;

export const requestAccountDeletionSchema = z.object({
  // A pessoa digita o próprio e-mail para confirmar que entende que a exclusão não tem volta.
  confirmEmail: z.email().transform((email) => email.toLowerCase()),
});

export type RequestAccountDeletionInput = z.infer<typeof requestAccountDeletionSchema>;

export const accountDeletionSchema = z.object({
  deletedAt: z.string(),
  // Falso quando a API não tem a chave secreta do Supabase: o login ainda existe e precisa ser removido no painel do Supabase.
  signInRemoved: z.boolean(),
});

export type AccountDeletionDto = z.infer<typeof accountDeletionSchema>;
