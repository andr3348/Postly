import { z } from 'zod';

export const deactivateUserSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export type DeactivateUserDto = z.infer<typeof deactivateUserSchema>;
