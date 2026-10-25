import { z } from 'zod';

/**
 * Query del callback de LinkedIn. El diálogo agrega `error` y
 * `error_description` cuando el usuario cancela; el backend solo necesita el
 * código, el state y el error.
 */
export const linkedInOAuthCallbackQuerySchema = z.object({
  code: z.string().optional(),
  state: z.string().optional(),
  error: z.string().optional(),
  error_description: z.string().optional(),
});

export type LinkedInOAuthCallbackQueryDto = z.infer<
  typeof linkedInOAuthCallbackQuerySchema
>;
