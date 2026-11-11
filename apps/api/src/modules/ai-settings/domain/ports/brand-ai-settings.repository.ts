import type { BrandAiSettingsWithSecrets } from '../brand-ai-settings.entity.js';

/**
 * Datos de actualización. Semántica de secretos y campos sensibles:
 * - `undefined`: conservar el valor actual.
 * - `null`: limpiar (volver al respaldo de entorno).
 * - valor: guardar (los secretos se cifran en el adaptador).
 */
export interface UpdateBrandAiSettingsData {
  readonly geminiApiKey?: string | null;
  readonly geminiTextModel?: string | null;
  readonly geminiTextFallbackModel?: string | null;
  readonly falKey?: string | null;
  readonly falImageModel?: string | null;
  readonly falVideoModel?: string | null;
  readonly falPollIntervalMs?: number | null;
  readonly falTimeoutMs?: number | null;
  readonly r2AccountId?: string | null;
  readonly r2AccessKeyId?: string | null;
  readonly r2SecretAccessKey?: string | null;
  readonly r2Bucket?: string | null;
  readonly r2PublicBaseUrl?: string | null;
  readonly r2Endpoint?: string | null;
  readonly r2MaxUploadBytes?: number | null;
}

export interface BrandAiSettingsRepository {
  findByBrandId(brandId: string): Promise<BrandAiSettingsWithSecrets | null>;
  upsert(
    brandId: string,
    data: UpdateBrandAiSettingsData,
  ): Promise<BrandAiSettingsWithSecrets>;
}

export const BRAND_AI_SETTINGS_REPOSITORY: unique symbol = Symbol(
  'BrandAiSettingsRepository',
);
