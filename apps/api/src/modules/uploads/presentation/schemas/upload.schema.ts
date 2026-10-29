import { z } from 'zod';

export const uploadKindSchema = z.enum(['brand-logo', 'publication-media']);

export const uploadQuerySchema = z.object({
  kind: uploadKindSchema,
  brandId: z.string().min(1).max(100).optional(),
});

export type UploadQueryDto = z.infer<typeof uploadQuerySchema>;
