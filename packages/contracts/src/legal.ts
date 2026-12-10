import { z } from 'zod';

// Mudou o texto dos termos ou da política? Suba a versão: quem aceitou a anterior aceita de novo.
export const currentLegalVersions = {
  termsOfUse: '2026-12-09',
  privacyPolicy: '2026-12-09',
} as const;

export const consentPurposes = ['terms_of_use', 'privacy_policy', 'marketing'] as const;
export const consentPurposeSchema = z.enum(consentPurposes);
export type ConsentPurpose = z.infer<typeof consentPurposeSchema>;

// web é o site; dashboard e mobile aparecem em registros antigos.
export const consentSources = ['web', 'dashboard', 'mobile'] as const;
export const consentSourceSchema = z.enum(consentSources);

export const recordConsentsSchema = z.object({
  source: consentSourceSchema,
  items: z
    .array(
      z.object({
        purpose: consentPurposeSchema,
        version: z.string().min(1).max(40),
        granted: z.boolean(),
      }),
    )
    .min(1)
    .max(consentPurposes.length),
});

export type RecordConsentsInput = z.infer<typeof recordConsentsSchema>;

export const consentRecordSchema = z.object({
  purpose: consentPurposeSchema,
  version: z.string(),
  granted: z.boolean(),
  source: consentSourceSchema,
  createdAt: z.string(),
});

export type ConsentRecordDto = z.infer<typeof consentRecordSchema>;

export const legalStatusSchema = z.object({
  termsOfUseVersion: z.string().nullable(),
  privacyPolicyVersion: z.string().nullable(),
  marketing: z.boolean(),
  // Verdadeiro quando falta aceitar a versão vigente dos termos ou da política.
  acceptanceRequired: z.boolean(),
});

export type LegalStatus = z.infer<typeof legalStatusSchema>;
