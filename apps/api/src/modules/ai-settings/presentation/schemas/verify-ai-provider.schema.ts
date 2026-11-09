import { z } from 'zod';
import { updateBrandAiSettingsSchema } from './update-ai-settings.schema.js';

export const verifyAiProviderSchema = updateBrandAiSettingsSchema
  .omit({ falPollIntervalMs: true, falTimeoutMs: true, r2MaxUploadBytes: true })
  .extend({
    provider: z.enum(['GEMINI', 'FAL', 'R2']),
  });

export type VerifyAiProviderDto = z.infer<typeof verifyAiProviderSchema>;
