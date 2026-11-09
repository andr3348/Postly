/**
 * Configuración de proveedores de IA de una marca.
 *
 * La vista segura nunca incluye secretos: solo indica si están configurados.
 * `null` en un campo significa "usar la variable de entorno de respaldo".
 */
export interface BrandAiSettings {
  readonly brandId: string;
  readonly geminiTextModel: string | null;
  readonly geminiTextFallbackModel: string | null;
  readonly falImageModel: string | null;
  readonly falVideoModel: string | null;
  readonly falPollIntervalMs: number | null;
  readonly falTimeoutMs: number | null;
  readonly r2AccountId: string | null;
  readonly r2AccessKeyId: string | null;
  readonly r2Bucket: string | null;
  readonly r2PublicBaseUrl: string | null;
  readonly r2Endpoint: string | null;
  readonly r2MaxUploadBytes: number | null;
  readonly hasGeminiApiKey: boolean;
  readonly hasFalKey: boolean;
  readonly hasR2SecretAccessKey: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/** Vista interna con secretos descifrados; nunca sale por HTTP. */
export interface BrandAiSettingsWithSecrets extends BrandAiSettings {
  readonly geminiApiKey: string | null;
  readonly falKey: string | null;
  readonly r2SecretAccessKey: string | null;
}

export function toSafeBrandAiSettings(
  settings: BrandAiSettingsWithSecrets,
): BrandAiSettings {
  return {
    brandId: settings.brandId,
    geminiTextModel: settings.geminiTextModel,
    geminiTextFallbackModel: settings.geminiTextFallbackModel,
    falImageModel: settings.falImageModel,
    falVideoModel: settings.falVideoModel,
    falPollIntervalMs: settings.falPollIntervalMs,
    falTimeoutMs: settings.falTimeoutMs,
    r2AccountId: settings.r2AccountId,
    r2AccessKeyId: settings.r2AccessKeyId,
    r2Bucket: settings.r2Bucket,
    r2PublicBaseUrl: settings.r2PublicBaseUrl,
    r2Endpoint: settings.r2Endpoint,
    r2MaxUploadBytes: settings.r2MaxUploadBytes,
    hasGeminiApiKey: settings.hasGeminiApiKey,
    hasFalKey: settings.hasFalKey,
    hasR2SecretAccessKey: settings.hasR2SecretAccessKey,
    createdAt: settings.createdAt,
    updatedAt: settings.updatedAt,
  };
}

/** Respuesta de una marca sin fila guardada (todo cae a `.env`). */
export function emptyBrandAiSettings(brandId: string): BrandAiSettings {
  const now = new Date();
  return {
    brandId,
    geminiTextModel: null,
    geminiTextFallbackModel: null,
    falImageModel: null,
    falVideoModel: null,
    falPollIntervalMs: null,
    falTimeoutMs: null,
    r2AccountId: null,
    r2AccessKeyId: null,
    r2Bucket: null,
    r2PublicBaseUrl: null,
    r2Endpoint: null,
    r2MaxUploadBytes: null,
    hasGeminiApiKey: false,
    hasFalKey: false,
    hasR2SecretAccessKey: false,
    createdAt: now,
    updatedAt: now,
  };
}
