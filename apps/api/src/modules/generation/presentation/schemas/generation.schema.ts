import { z } from 'zod';

export const generationPlatformSchema = z.enum([
  'FACEBOOK',
  'INSTAGRAM',
  'LINKEDIN',
  'TIKTOK',
]);

export const generationFormatSchema = z.enum(['FEED', 'REEL']);

export const generationMediaTypeSchema = z.enum(['IMAGE', 'VIDEO']);

export const generationAspectRatioSchema = z.enum(['16:9', '9:16', '1:1']);

export const generationVideoDurationSchema = z.number().int().min(3).max(15);

export const generationHistoryItemSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(3000),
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

/** Variante previa que el usuario pide corregir o de la que pide alternativas. */
const previousVariantSchema = z.object({
  title: z.string().trim().min(1).max(200),
  copy: z.string().trim().min(1).max(10000),
  hashtags: z.array(z.string().trim().max(100)).max(30).default([]),
  cta: z.string().trim().max(800).default(''),
  // Un borrador existente puede no tener mediaPrompt: el contexto es el copy.
  mediaPrompt: z.string().trim().max(4000).default(''),
  altText: z.string().trim().max(1000).default(''),
});

/** Paso 1 (UI): genera solo el texto, sin persistir nada. */
export const generateCopySchema = z
  .object({
    brandId: z.string().min(1).max(100),
    prompt: z.string().trim().max(10000).optional(),
    platform: generationPlatformSchema.optional(),
    format: generationFormatSchema.optional(),
    mediaType: generationMediaTypeSchema.optional(),
    templateId: z.string().min(1).max(100).optional(),
    /** Inconformidad o cambios pedidos sobre las variantes previas. */
    feedback: z.string().trim().min(1).max(2000).optional(),
    /** Variantes ya mostradas para corregir o variar sin perder el contexto. */
    previousVariants: z.array(previousVariantSchema).min(1).max(5).optional(),
  })
  .superRefine((data, context) => {
    const hasBrief =
      (data.prompt !== undefined && data.prompt.trim() !== '') ||
      data.templateId !== undefined;
    if (!hasBrief && (data.previousVariants?.length ?? 0) === 0) {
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
export const generateMediaSchema = z
  .object({
    brandId: z.string().min(1).max(100),
    prompt: z.string().trim().min(1).max(10000),
    mediaType: generationMediaTypeSchema,
    format: generationFormatSchema.optional(),
    duration: generationVideoDurationSchema.optional(),
    aspectRatio: generationAspectRatioSchema.optional(),
    negativePrompt: z.string().trim().max(2500).optional(),
  })
  .superRefine((data, context) => {
    if (data.format === 'REEL' && data.mediaType !== 'VIDEO') {
      context.addIssue({
        code: 'custom',
        path: ['mediaType'],
        message: 'Los Reels requieren mediaType=VIDEO',
      });
    }
    const hasVideoOptions =
      data.duration !== undefined ||
      data.aspectRatio !== undefined ||
      (data.negativePrompt !== undefined && data.negativePrompt !== '');
    if (data.mediaType !== 'VIDEO' && hasVideoOptions) {
      context.addIssue({
        code: 'custom',
        path: ['mediaType'],
        message:
          'La duración, la relación de aspecto y el prompt negativo solo aplican a video',
      });
    }
    if (
      data.format === 'REEL' &&
      data.aspectRatio !== undefined &&
      data.aspectRatio !== '9:16'
    ) {
      context.addIssue({
        code: 'custom',
        path: ['aspectRatio'],
        message: 'Los Reels solo admiten la relación de aspecto 9:16',
      });
    }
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
