import { z } from 'zod';
import { isValidCpf, normalizeCpf } from './cpf.js';
import { legalStatusSchema } from './legal.js';

export const cpfSchema = z
  .string()
  .transform(normalizeCpf)
  .refine(isValidCpf, { message: 'CPF inválido' });

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(3).max(120),
  cpf: cpfSchema.optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?\d{10,15}$/, 'Telefone inválido')
    .optional(),
  birthDate: z.iso.date().optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const profileSchema = z.object({
  fullName: z.string().nullable(),
  cpfMasked: z.string().nullable(),
  phone: z.string().nullable(),
  birthDate: z.string().nullable(),
});

export const meSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  profile: profileSchema.nullable(),
  legal: legalStatusSchema,
});

export type Me = z.infer<typeof meSchema>;
export type Profile = z.infer<typeof profileSchema>;
