import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { BrandAiSettingsWithSecrets } from '../domain/brand-ai-settings.entity.js';
import {
  type AiConfigResolver,
  type FalConfig,
  type GeminiConfig,
  type R2Config,
} from '../domain/ports/ai-config.resolver.js';
import {
  BRAND_AI_SETTINGS_REPOSITORY,
  type BrandAiSettingsRepository,
} from '../domain/ports/brand-ai-settings.repository.js';

const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
const DEFAULT_GEMINI_FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_FAL_IMAGE_MODEL = 'fal-ai/flux/schnell';
const DEFAULT_FAL_VIDEO_MODEL =
  'fal-ai/kling-video/v3/turbo/standard/text-to-video';
const DEFAULT_FAL_POLL_INTERVAL_MS = 2_000;
const DEFAULT_FAL_TIMEOUT_MS = 600_000;
const DEFAULT_R2_MAX_UPLOAD_BYTES = 200 * 1024 * 1024;
const CACHE_TTL_MS = 30_000;

interface CacheEntry<T> {
  readonly value: T;
  readonly expiresAt: number;
}

const ENV_CACHE_KEY = '__env__';

/**
 * Implementación del resolver con prioridad DB → entorno → default.
 *
 * Una caché corta (30 s) evita leer la DB en cada subida o generación; el
 * caso de uso de actualización llama a `invalidate(brandId)` al guardar.
 */
@Injectable()
export class PrismaAiConfigResolver implements AiConfigResolver {
  private readonly cache = new Map<string, CacheEntry<unknown>>();

  constructor(
    @Inject(BRAND_AI_SETTINGS_REPOSITORY)
    private readonly settings: BrandAiSettingsRepository,
    private readonly config: ConfigService,
  ) {}

  async resolveGemini(
    brandId: string | null | undefined,
  ): Promise<GeminiConfig | null> {
    return this.cached(`gemini:${brandId ?? ENV_CACHE_KEY}`, async () => {
      const stored = await this.load(brandId);
      const apiKey = firstNonEmpty(stored?.geminiApiKey, this.env('GEMINI_API_KEY'));
      if (apiKey === null) {
        return null;
      }
      return {
        apiKey,
        primaryModel:
          firstNonEmpty(stored?.geminiTextModel, this.env('GEMINI_TEXT_MODEL')) ??
          DEFAULT_GEMINI_MODEL,
        fallbackModel:
          firstNonEmpty(
            stored?.geminiTextFallbackModel,
            this.env('GEMINI_TEXT_FALLBACK_MODEL'),
          ) ?? DEFAULT_GEMINI_FALLBACK_MODEL,
      };
    });
  }

  async resolveFal(
    brandId: string | null | undefined,
  ): Promise<FalConfig | null> {
    return this.cached(`fal:${brandId ?? ENV_CACHE_KEY}`, async () => {
      const stored = await this.load(brandId);
      const apiKey = firstNonEmpty(stored?.falKey, this.env('FAL_KEY'));
      if (apiKey === null) {
        return null;
      }
      return {
        apiKey,
        imageModel:
          firstNonEmpty(stored?.falImageModel, this.env('FAL_IMAGE_MODEL')) ??
          DEFAULT_FAL_IMAGE_MODEL,
        videoModel:
          firstNonEmpty(stored?.falVideoModel, this.env('FAL_VIDEO_MODEL')) ??
          DEFAULT_FAL_VIDEO_MODEL,
        pollIntervalMs:
          stored?.falPollIntervalMs ??
          toPositiveInt(
            this.env('FAL_POLL_INTERVAL_MS'),
            DEFAULT_FAL_POLL_INTERVAL_MS,
          ),
        timeoutMs:
          stored?.falTimeoutMs ??
          toPositiveInt(this.env('FAL_TIMEOUT_MS'), DEFAULT_FAL_TIMEOUT_MS),
      };
    });
  }

  async resolveR2(
    brandId: string | null | undefined,
  ): Promise<R2Config | null> {
    return this.cached(`r2:${brandId ?? ENV_CACHE_KEY}`, async () => {
      const stored = await this.load(brandId);
      const accountId = firstNonEmpty(
        stored?.r2AccountId,
        this.env('R2_ACCOUNT_ID'),
      );
      const accessKeyId = firstNonEmpty(
        stored?.r2AccessKeyId,
        this.env('R2_ACCESS_KEY_ID'),
      );
      const secretAccessKey = firstNonEmpty(
        stored?.r2SecretAccessKey,
        this.env('R2_SECRET_ACCESS_KEY'),
      );
      const bucket = firstNonEmpty(stored?.r2Bucket, this.env('R2_BUCKET'));
      const publicBaseUrl = stripTrailingSlash(
        firstNonEmpty(stored?.r2PublicBaseUrl, this.env('R2_PUBLIC_BASE_URL')),
      );
      const endpoint = stripTrailingSlash(
        firstNonEmpty(stored?.r2Endpoint, this.env('R2_ENDPOINT')) ??
          (accountId === null
            ? null
            : `https://${accountId}.r2.cloudflarestorage.com`),
      );

      if (
        accessKeyId === null ||
        secretAccessKey === null ||
        bucket === null ||
        publicBaseUrl === null ||
        endpoint === null
      ) {
        return null;
      }

      return {
        accountId,
        accessKeyId,
        secretAccessKey,
        bucket,
        publicBaseUrl,
        endpoint,
        maxUploadBytes: resolveR2MaxUploadBytes(
          stored?.r2MaxUploadBytes,
          this.env('R2_MAX_UPLOAD_BYTES'),
        ),
      };
    });
  }

  invalidate(brandId: string): void {
    this.cache.delete(`gemini:${brandId}`);
    this.cache.delete(`fal:${brandId}`);
    this.cache.delete(`r2:${brandId}`);
  }

  private async load(
    brandId: string | null | undefined,
  ): Promise<BrandAiSettingsWithSecrets | null> {
    if (brandId === null || brandId === undefined) {
      return null;
    }
    return this.settings.findByBrandId(brandId);
  }

  private env(name: string): string | null {
    return firstNonEmpty(this.config.get<string>(name));
  }

  private async cached<T>(key: string, load: () => Promise<T>): Promise<T> {
    const entry = this.cache.get(key) as CacheEntry<T> | undefined;
    if (entry !== undefined && entry.expiresAt > Date.now()) {
      return entry.value;
    }
    const value = await load();
    this.cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
    return value;
  }
}

function firstNonEmpty(
  ...values: readonly (string | null | undefined)[]
): string | null {
  for (const value of values) {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed !== '') {
        return trimmed;
      }
    }
  }
  return null;
}

function stripTrailingSlash(value: string | null): string | null {
  return value === null ? null : value.replace(/\/+$/, '');
}

function toPositiveInt(
  value: string | null | undefined,
  fallback: number,
): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * A diferencia de los intervalos de fal (donde un valor inválido cae al
 * default), R2_MAX_UPLOAD_BYTES conserva el fail-fast histórico: un valor
 * inválido se representa como 0 y el storage lo rechaza con R2_NOT_CONFIGURED.
 */
function resolveR2MaxUploadBytes(
  stored: number | null | undefined,
  env: string | null,
): number {
  if (stored !== null && stored !== undefined) {
    return Number.isSafeInteger(stored) && stored > 0 ? stored : 0;
  }
  if (env === null) {
    return DEFAULT_R2_MAX_UPLOAD_BYTES;
  }
  const parsed = Number(env);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 0;
}
