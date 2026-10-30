import { z } from 'zod';

/** Organización elegida por el usuario en el selector del callback. */
export const linkedInOAuthCompleteSchema = z.object({
  organizationId: z.string().trim().min(1).max(200),
});

export type LinkedInOAuthCompleteDto = z.infer<typeof linkedInOAuthCompleteSchema>;
