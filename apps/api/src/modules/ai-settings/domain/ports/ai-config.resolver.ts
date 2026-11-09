/** Configuración resuelta de Gemini lista para el adaptador HTTP. */
export interface GeminiConfig {
  readonly apiKey: string;
  readonly primaryModel: string;
  readonly fallbackModel: string;
}

/** Configuración resuelta de fal.ai lista para el adaptador HTTP. */
export interface FalConfig {
  readonly apiKey: string;
  readonly imageModel: string;
  readonly videoModel: string;
  readonly pollIntervalMs: number;
  readonly timeoutMs: number;
}

/** Configuración resuelta de R2 lista para el cliente S3. */
export interface R2Config {
  readonly accountId: string | null;
  readonly accessKeyId: string;
  readonly secretAccessKey: string;
  readonly bucket: string;
  readonly publicBaseUrl: string;
  readonly endpoint: string;
  readonly maxUploadBytes: number;
}

/**
 * Resuelve la configuración de IA de una marca con la prioridad
 * `valor guardado en DB → variable de entorno → default`.
 *
 * Devuelve `null` cuando no hay credenciales utilizables; los adaptadores lo
 * traducen a sus errores `*_NOT_CONFIGURED`.
 */
export interface AiConfigResolver {
  resolveGemini(brandId: string | null | undefined): Promise<GeminiConfig | null>;
  resolveFal(brandId: string | null | undefined): Promise<FalConfig | null>;
  resolveR2(brandId: string | null | undefined): Promise<R2Config | null>;
  /** Limpia la caché tras guardar la configuración de una marca. */
  invalidate(brandId: string): void;
}

export const AI_CONFIG_RESOLVER: unique symbol = Symbol('AiConfigResolver');
