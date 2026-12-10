import { z } from 'zod';

export const dependencyStatusSchema = z.enum(['up', 'down']);

// O Redis é opcional: sem REDIS_URL a API roda sem ele e o readiness reporta "disabled".
export const optionalDependencyStatusSchema = z.enum(['up', 'down', 'disabled']);

export const readinessSchema = z.object({
  status: dependencyStatusSchema,
  checks: z.object({
    database: dependencyStatusSchema,
    redis: optionalDependencyStatusSchema,
  }),
});

export type Readiness = z.infer<typeof readinessSchema>;
