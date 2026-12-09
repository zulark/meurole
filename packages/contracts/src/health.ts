import { z } from 'zod';

export const dependencyStatusSchema = z.enum(['up', 'down']);

export const readinessSchema = z.object({
  status: dependencyStatusSchema,
  checks: z.object({
    database: dependencyStatusSchema,
    redis: dependencyStatusSchema,
  }),
});

export type Readiness = z.infer<typeof readinessSchema>;
