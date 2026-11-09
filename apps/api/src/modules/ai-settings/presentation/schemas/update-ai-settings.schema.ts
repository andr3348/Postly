import { z } from 'zod';
import {
  isR2PrivateEndpoint,
  isSafePublicHttpsUrl,
} from '../../../../shared/network-safety.js';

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

const safeHttpsUrl = () =>
  z
    .union([
      z.literal(''),
      z
        .string()
        .trim()
        .max(2000)
        .refine(isSafePublicHttpsUrl, {
          message:
            'Debe ser una URL HTTPS pública, sin IPs privadas, credenciales ni puertos distintos de 443.',
        }),
    ])
    .nullable()
    .optional()
    .transform((value) => (value === '' ? null : value));

const safePublicBaseUrl = () =>
  safeHttpsUrl().refine(
    (value) =>
      value === null || value === undefined || !isR2PrivateEndpoint(value),
    {
      message:
        'La URL pública no puede apuntar al endpoint S3 privado de R2.',
    },
  );

const optionalPositiveInt = (max: number) =>
  z.number().int().positive().max(max).nullable().optional();

export const updateBrandAiSettingsSchema = z.object({
  geminiApiKey: optionalText(8000),
  geminiTextModel: optionalText(200),
  geminiTextFallbackModel: optionalText(200),
  falKey: optionalText(8000),
  falImageModel: optionalText(200),
  falVideoModel: optionalText(200),
  falPollIntervalMs: optionalPositiveInt(60_000),
  falTimeoutMs: optionalPositiveInt(900_000),
  r2AccountId: optionalText(200),
  r2AccessKeyId: optionalText(500),
  r2SecretAccessKey: optionalText(8000),
  r2Bucket: optionalText(200),
  r2PublicBaseUrl: safePublicBaseUrl(),
  r2Endpoint: safeHttpsUrl(),
  r2MaxUploadBytes: optionalPositiveInt(2_147_483_647),
});

export type UpdateBrandAiSettingsDto = z.infer<
  typeof updateBrandAiSettingsSchema
>;
