import { z } from 'zod';
import { isValidCnpj, normalizeCnpj } from './cnpj.js';

export const organizationRoles = ['owner', 'admin', 'finance', 'operator'] as const;
export const organizationRoleSchema = z.enum(organizationRoles);
export type OrganizationRole = z.infer<typeof organizationRoleSchema>;

// Aceita "@perfil", "perfil" ou o link do perfil; guarda só o nome de usuário.
export const instagramHandleSchema = z
  .string()
  .trim()
  .transform((value) =>
    value
      .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
      .replace(/^@/, '')
      .replace(/[/?#].*$/, ''),
  )
  .pipe(z.string().regex(/^[A-Za-z0-9._]{1,30}$/, 'Perfil do Instagram inválido'));

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  document: z.string().transform(normalizeCnpj).refine(isValidCnpj, 'CNPJ inválido'),
  instagramHandle: instagramHandleSchema.nullable().optional(),
});

export const updateOrganizationSchema = createOrganizationSchema.partial();

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;

export const organizationSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  document: z.string().nullable(),
  instagramHandle: z.string().nullable(),
  status: z.enum(['active', 'suspended']),
  createdAt: z.string(),
});

export const myOrganizationSchema = organizationSchema.extend({ role: organizationRoleSchema });

export type OrganizationDto = z.infer<typeof organizationSchema>;
export type MyOrganizationDto = z.infer<typeof myOrganizationSchema>;

export const memberSchema = z.object({
  userId: z.uuid(),
  email: z.string(),
  fullName: z.string().nullable(),
  role: organizationRoleSchema,
  joinedAt: z.string(),
});

export type MemberDto = z.infer<typeof memberSchema>;

export const updateMemberRoleSchema = z.object({ role: organizationRoleSchema });

export const createInviteSchema = z.object({
  email: z.email().transform((email) => email.toLowerCase()),
  role: organizationRoleSchema,
});

export type CreateInviteInput = z.infer<typeof createInviteSchema>;

export const inviteSchema = z.object({
  id: z.uuid(),
  organizationId: z.uuid(),
  organizationName: z.string().optional(),
  email: z.string(),
  role: organizationRoleSchema,
  expiresAt: z.string(),
  acceptedAt: z.string().nullable(),
});

export const createdInviteSchema = inviteSchema.extend({
  token: z.string().describe('Mostrado uma única vez; enviado ao convidado'),
});

export const acceptInviteSchema = z.object({ token: z.string().min(20) });

export type InviteDto = z.infer<typeof inviteSchema>;
export type CreatedInviteDto = z.infer<typeof createdInviteSchema>;
