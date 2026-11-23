import { z } from 'zod';

export const publicationStatusSchema = z.enum([
  'DRAFT',
  'PENDING_APPROVAL',
  'SCHEDULED',
  'PROCESSING',
  'PUBLISHED',
  'PARTIAL',
  'FAILED',
]);

/**
 * Título opcional del borrador: se recorta, vacío → `null` (limpia) y `null`
 * explícito también se acepta. Límite 200: es encabezado del dashboard, la
 * caption pública sigue siendo `copy`.
 */
const publicationTitleSchema = z
  .string()
  .trim()
  .max(200, 'El título no puede superar los 200 caracteres')
  .transform((value) => (value === '' ? null : value));

export const createPublicationSchema = z.object({
  brandId: z.string().min(1).max(100),
  originalPrompt: z.string().max(10000).optional(),
  title: publicationTitleSchema.nullable().optional(),
  copy: z.string().trim().min(1).max(10000),
  mediaUrl: z.url().max(2000),
  mediaType: z.enum(['IMAGE', 'VIDEO']).optional(),
  modelText: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9._-]+$/i, 'Modelo inválido')
    .optional(),
  modelMedia: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .regex(/^[a-z0-9._:/-]+$/i, 'Modelo inválido')
    .optional(),
  promptTemplateId: z.string().min(1).max(100).optional(),
});

export type CreatePublicationDto = z.infer<typeof createPublicationSchema>;

export const updateDraftSchema = z.object({
  originalPrompt: z.string().max(10000).optional(),
  title: publicationTitleSchema.nullable().optional(),
  copy: z.string().trim().min(1).max(10000).optional(),
  mediaUrl: z.url().max(2000).optional(),
  mediaType: z.enum(['IMAGE', 'VIDEO']).optional(),
  modelMedia: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .regex(/^[a-z0-9._:/-]+$/i, 'Modelo inválido')
    .nullable()
    .optional(),
});

export type UpdateDraftDto = z.infer<typeof updateDraftSchema>;

export const approvePublicationSchema = z.object({
  scheduledAt: z.string().datetime(),
});

export type ApprovePublicationDto = z.infer<typeof approvePublicationSchema>;

export const listPublicationsSchema = z.object({
  brandId: z.string().min(1).max(100).optional(),
  status: publicationStatusSchema.optional(),
});

export type ListPublicationsDto = z.infer<typeof listPublicationsSchema>;

/**
 * Galería de medios: `brandId` obligatorio y página/limit acotados. Los
 * parámetros llegan como strings; `coerce` los convierte antes de la consulta.
 */
export const listMediaLibrarySchema = z.object({
  brandId: z.string().min(1).max(100),
  mediaType: z.enum(['IMAGE', 'VIDEO']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});

export type ListMediaLibraryDto = z.infer<typeof listMediaLibrarySchema>;

/** Últimos eventos de la bitácora para la vista ADMIN. */
export const listAuditSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export type ListAuditDto = z.infer<typeof listAuditSchema>;

export const publicationAuditActionSchema = z.enum([
  'CREATED',
  'SUBMITTED',
  'APPROVED',
  'REJECTED',
  'RETRIED',
  'DISPATCHED',
  'REPORTED',
  'EXPIRED',
]);

/** Filtros opcionales del historial de una publicación (estado o actor). */
export const listPublicationAuditSchema = z.object({
  action: publicationAuditActionSchema.optional(),
  actorUserId: z.string().min(1).max(100).optional(),
  status: publicationStatusSchema.optional(),
});

export type ListPublicationAuditDto = z.infer<typeof listPublicationAuditSchema>;

export const targetPlatformSchema = z.enum([
  'FACEBOOK',
  'INSTAGRAM',
  'LINKEDIN',
  'TIKTOK',
]);

export const targetFormatSchema = z.enum(['FEED', 'REEL']);

export const addTargetSchema = z.object({
  platform: targetPlatformSchema,
  format: targetFormatSchema.optional(),
});

export type AddTargetDto = z.infer<typeof addTargetSchema>;

export const updateTargetFormatSchema = z.object({
  format: targetFormatSchema,
});

export type UpdateTargetFormatDto = z.infer<typeof updateTargetFormatSchema>;

export const retryPublicationSchema = z
  .object({
    platforms: z
      .array(z.enum(['FACEBOOK', 'INSTAGRAM']))
      .min(1, 'Selecciona al menos un canal')
      .max(2),
  })
  .refine((value) => new Set(value.platforms).size === value.platforms.length, {
    message: 'No repitas canales',
    path: ['platforms'],
  });

export type RetryPublicationDto = z.infer<typeof retryPublicationSchema>;

const nonNegativeMetric = z.number().int().min(0).max(1_000_000_000).optional();

export const recordMetricSchema = z.object({
  impressions: nonNegativeMetric,
  likes: nonNegativeMetric,
  comments: nonNegativeMetric,
  shares: nonNegativeMetric,
  clicks: nonNegativeMetric,
});

export type RecordMetricDto = z.infer<typeof recordMetricSchema>;
