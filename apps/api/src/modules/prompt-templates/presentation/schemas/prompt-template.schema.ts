import { z } from 'zod';

export const promptTemplatePlatformSchema = z.enum([
  'FACEBOOK',
  'INSTAGRAM',
  'LINKEDIN',
  'TIKTOK',
]);

export const promptTemplateFormatSchema = z.enum(['FEED', 'REEL']);

export const promptTemplateMediaTypeSchema = z.enum(['IMAGE', 'VIDEO']);

const promptTextField = z.string().trim().min(1).max(10000);

export const createPromptTemplateSchema = z.object({
  brandId: z.string().min(1).max(100),
  name: z.string().trim().min(1).max(100),
  category: z.string().trim().min(1).max(100),
  description: z.string().trim().max(1000).optional().nullable(),
  textPrompt: promptTextField,
  mediaPrompt: promptTextField,
  defaultPlatform: promptTemplatePlatformSchema.optional().nullable(),
  defaultFormat: promptTemplateFormatSchema.optional().nullable(),
  defaultMediaType: promptTemplateMediaTypeSchema.optional().nullable(),
  isActive: z.boolean().optional(),
  sortOrder: z.int().min(0).max(10000).optional(),
});

export type CreatePromptTemplateDto = z.infer<
  typeof createPromptTemplateSchema
>;

export const updatePromptTemplateSchema = createPromptTemplateSchema
  .omit({ brandId: true })
  .partial();

export type UpdatePromptTemplateDto = z.infer<
  typeof updatePromptTemplateSchema
>;

export const listPromptTemplatesSchema = z.object({
  brandId: z.string().min(1).max(100),
});

export type ListPromptTemplatesDto = z.infer<
  typeof listPromptTemplatesSchema
>;

export const seedDefaultPromptTemplatesSchema = z.object({
  brandId: z.string().min(1).max(100),
});

export type SeedDefaultPromptTemplatesDto = z.infer<
  typeof seedDefaultPromptTemplatesSchema
>;
