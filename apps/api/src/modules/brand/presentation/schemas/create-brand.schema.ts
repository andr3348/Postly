import { z } from 'zod';

export const createBrandSchema = z.object({
  name: z.string().trim().min(1).max(100),
  logoUrl: z.url().max(1000).optional().nullable(),
  websiteUrl: z.url().max(1000).optional().nullable(),
  aiTone: z.string().max(200).optional(),
  aiBrandVoice: z.string().max(2000).optional().nullable(),
  aiTargetAudience: z.string().max(2000).optional().nullable(),
  defaultHashtags: z.array(z.string().max(50)).optional(),
  brandColors: z
    .array(z.string().regex(/^#[0-9a-fA-F]{6}$/))
    .max(12)
    .optional(),
  visualStyle: z.string().max(2000).optional().nullable(),
});

export type CreateBrandDto = z.infer<typeof createBrandSchema>;
