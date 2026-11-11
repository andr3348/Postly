import { z } from "zod";
import {
  publicationFormatSchema,
  publicationMediaSchema,
  publicationPlatformSchema,
} from "@/features/publications/schemas";

export const promptTemplateFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "El nombre es requerido")
    .max(100, "El nombre es demasiado largo"),
  category: z
    .string()
    .trim()
    .min(1, "La categoría es requerida")
    .max(100, "La categoría es demasiado larga"),
  description: z
    .string()
    .trim()
    .max(1000, "La descripción es demasiado larga")
    .nullable()
    .optional(),
  textPrompt: z
    .string()
    .trim()
    .min(1, "El prompt de texto es requerido")
    .max(10000, "El prompt de texto es demasiado largo"),
  mediaPrompt: z
    .string()
    .trim()
    .min(1, "El prompt de media es requerido")
    .max(10000, "El prompt de media es demasiado largo"),
  defaultPlatform: publicationPlatformSchema.optional().nullable(),
  defaultFormat: publicationFormatSchema.optional().nullable(),
  defaultMediaType: publicationMediaSchema.optional().nullable(),
  isActive: z.boolean(),
  sortOrder: z.number().int().min(0).max(10000),
});

export type PromptTemplateFormInput = z.infer<typeof promptTemplateFormSchema>;
