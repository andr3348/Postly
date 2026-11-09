import { z } from 'zod';

/**
 * Campo de texto opcional. La cadena vacía se normaliza a `null` para que la
 * UI pueda limpiar un valor y volver al respaldo de entorno.
 */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((value) => (value === '' ? null : value));

const optionalUrl = () =>
  z
    .union([z.literal(''), z.url().max(2000)])
    .nullable()
    .optional()
    .transform((value) => (value === '' ? null : value));

const optionalPositiveInt = () =>
  z.number().int().positive().max(2_147_483_647).nullable().optional();

export const updateBrandAiSettingsSchema = z.object({
  geminiApiKey: optionalText(8000),
  geminiTextModel: optionalText(200),
  geminiTextFallbackModel: optionalText(200),
  falKey: optionalText(8000),
  falImageModel: optionalText(200),
  falVideoModel: optionalText(200),
  falPollIntervalMs: optionalPositiveInt(),
  falTimeoutMs: optionalPositiveInt(),
  r2AccountId: optionalText(200),
  r2AccessKeyId: optionalText(500),
  r2SecretAccessKey: optionalText(8000),
  r2Bucket: optionalText(200),
  r2PublicBaseUrl: optionalUrl(),
  r2Endpoint: optionalUrl(),
  r2MaxUploadBytes: optionalPositiveInt(),
});

export type UpdateBrandAiSettingsDto = z.infer<
  typeof updateBrandAiSettingsSchema
>;
