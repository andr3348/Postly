import { z } from 'zod';

export const analyticsQuerySchema = z.object({
  brandId: z.string().min(1).max(100).optional(),
});

export type AnalyticsQueryDto = z.infer<typeof analyticsQuerySchema>;

export const analyticsInsightRequestSchema = z.object({
  brandId: z.string().min(1).max(100),
  /** Fuerza la regeneración (sujeta al cooldown de 10 min del backend). */
  refresh: z.boolean().optional().default(false),
});

export type AnalyticsInsightRequestDto = z.infer<
  typeof analyticsInsightRequestSchema
>;
