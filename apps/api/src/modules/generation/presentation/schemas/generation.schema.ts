import { z } from 'zod';

export const generationPlatformSchema = z.enum([
  'FACEBOOK',
  'INSTAGRAM',
  'LINKEDIN',
  'TIKTOK',
]);

export const generationFormatSchema = z.enum(['FEED', 'REEL']);

export const generationMediaTypeSchema = z.enum(['IMAGE', 'VIDEO']);

export const generationHistoryItemSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(2000),
});

export const generateTextSchema = z.object({
  brandId: z.string().min(1).max(100),
  mode: z.enum(['IDEAS', 'BRIEF']),
  prompt: z.string().trim().min(1).max(10000),
  platform: generationPlatformSchema.optional(),
  format: generationFormatSchema.optional(),
  mediaType: generationMediaTypeSchema.optional(),
  excludeIdeas: z.array(z.string().trim().min(1).max(500)).max(30).optional(),
  templateId: z.string().min(1).max(100).optional(),
  history: z.array(generationHistoryItemSchema).max(20).optional(),
});

export type GenerateTextDto = z.infer<typeof generateTextSchema>;

const reelPlatformRule = (
  data: {
    readonly format?: 'FEED' | 'REEL';
    readonly platform?: 'FACEBOOK' | 'INSTAGRAM' | 'LINKEDIN' | 'TIKTOK';
  },
  context: z.RefinementCtx,
): void => {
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
};

/** Paso 1 (UI): genera solo el texto, sin persistir nada. */
export const generateCopySchema = z
  .object({
    brandId: z.string().min(1).max(100),
    prompt: z.string().trim().max(10000).optional(),
    platform: generationPlatformSchema.optional(),
    format: generationFormatSchema.optional(),
    mediaType: generationMediaTypeSchema.optional(),
    templateId: z.string().min(1).max(100).optional(),
  })
  .superRefine((data, context) => {
    if (
      (data.prompt === undefined || data.prompt.trim() === '') &&
      data.templateId === undefined
    ) {
      context.addIssue({
        code: 'custom',
        path: ['prompt'],
        message: 'Escribe un brief o elige una plantilla',
      });
    }
    reelPlatformRule(data, context);
  });

export type GenerateCopyDto = z.infer<typeof generateCopySchema>;

/** Paso 2 (UI): genera y almacena solo la media. */
export const generateMediaSchema = z.object({
  brandId: z.string().min(1).max(100),
  prompt: z.string().trim().min(1).max(10000),
  mediaType: generationMediaTypeSchema,
  format: generationFormatSchema.optional(),
});

export type GenerateMediaDto = z.infer<typeof generateMediaSchema>;

export const generateAgentSchema = z
  .object({
    brandId: z.string().min(1).max(100),
    prompt: z.string().trim().min(1).max(10000),
    platform: generationPlatformSchema,
    format: generationFormatSchema,
    mediaType: generationMediaTypeSchema.optional(),
    templateId: z.string().min(1).max(100).optional(),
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
