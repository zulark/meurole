import { z } from 'zod';

export const authUserSchema = z.object({
  id: z.uuid(),
  email: z.email().optional(),
  role: z.string(),
  sessionId: z.string().optional(),
});

export type AuthUserDto = z.infer<typeof authUserSchema>;
