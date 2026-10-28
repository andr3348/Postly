import { z } from 'zod';

export const generationPlatformSchema = z.enum([
  'FACEBOOK',
  'INSTAGRAM',
  'LINKEDIN',
  'TIKTOK',
]);

export const generationFormatSchema = z.enum(['FEED', 'REEL']);

export const generationMediaTypeSchema = z.enum(['IMAGE', 'VIDEO']);

export const generateTextSchema = z.object({
  brandId: z.string().min(1).max(100),
  mode: z.literal('IDEAS'),
  prompt: z.string().trim().min(1).max(10000),
  platform: generationPlatformSchema.optional(),
  format: generationFormatSchema.optional(),
  mediaType: generationMediaTypeSchema.optional(),
  excludeIdeas: z.array(z.string().trim().min(1).max(500)).max(30).optional(),
});

export type GenerateTextDto = z.infer<typeof generateTextSchema>;

export const generateAgentSchema = z
  .object({
    brandId: z.string().min(1).max(100),
    prompt: z.string().trim().min(1).max(10000),
    platform: generationPlatformSchema,
    format: generationFormatSchema,
    mediaType: generationMediaTypeSchema.optional(),
  })
  .superRefine((data, context) => {
    if (
      data.format === 'REEL' &&
      data.platform !== 'FACEBOOK' &&
      data.platform !== 'INSTAGRAM'
    ) {
      context.addIssue({
        code: 'custom',
        path: ['format'],
        message: 'El formato REEL solo aplica a Facebook e Instagram',
      });
    }
  });

export type GenerateAgentDto = z.infer<typeof generateAgentSchema>;
