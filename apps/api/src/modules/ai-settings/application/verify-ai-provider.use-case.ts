import { Inject, Injectable } from '@nestjs/common';
import {
  AiSettingsVerificationError,
  BrandNotFoundError,
} from '../../../shared/errors.js';
import {
  BRANDS_REPOSITORY,
  type BrandsRepository,
} from '../../brand/domain/ports/brands.repository.js';
import {
  AI_CONFIG_RESOLVER,
  type AiConfigResolver,
  type R2Config,
} from '../domain/ports/ai-config.resolver.js';
import {
  FAL_VERIFIER,
  GEMINI_VERIFIER,
  R2_VERIFIER,
  type FalVerifier,
  type GeminiVerifier,
  type R2Verifier,
} from '../domain/ports/ai-provider-verifier.js';

export type AiSettingsProvider = 'GEMINI' | 'FAL' | 'R2';

export interface VerifyAiProviderInput {
  readonly brandId: string;
  readonly provider: AiSettingsProvider;
  readonly geminiApiKey?: string | null;
  readonly geminiTextModel?: string | null;
  readonly falKey?: string | null;
  readonly r2AccountId?: string | null;
  readonly r2AccessKeyId?: string | null;
  readonly r2SecretAccessKey?: string | null;
  readonly r2Bucket?: string | null;
  readonly r2PublicBaseUrl?: string | null;
  readonly r2Endpoint?: string | null;
}

export interface VerifyAiProviderResult {
  readonly valid: true;
  readonly provider: AiSettingsProvider;
  /** Dato no sensible para la UI (modelo o bucket validado). */
  readonly detail: string | null;
}

@Injectable()
export class VerifyAiProviderUseCase {
  constructor(
    @Inject(BRANDS_REPOSITORY) private readonly brands: BrandsRepository,
    @Inject(AI_CONFIG_RESOLVER) private readonly resolver: AiConfigResolver,
    @Inject(GEMINI_VERIFIER) private readonly gemini: GeminiVerifier,
    @Inject(FAL_VERIFIER) private readonly fal: FalVerifier,
    @Inject(R2_VERIFIER) private readonly r2: R2Verifier,
  ) {}

  async execute(
    input: VerifyAiProviderInput,
  ): Promise<VerifyAiProviderResult> {
    const brand = await this.brands.findById(input.brandId);
    if (brand === null) {
      throw new BrandNotFoundError(input.brandId);
    }

    if (input.provider === 'GEMINI') {
      const resolved = await this.resolver.resolveGemini(input.brandId);
      const apiKey = firstNonEmpty(input.geminiApiKey, resolved?.apiKey);
      if (apiKey === null) {
        throw notConfigured('GEMINI', 'Falta la API key de Gemini.');
      }
      const result = await this.gemini.verify({
        apiKey,
        model: firstNonEmpty(input.geminiTextModel, resolved?.primaryModel),
      });
      return { valid: true, provider: 'GEMINI', detail: result.detail };
    }

    if (input.provider === 'FAL') {
      const resolved = await this.resolver.resolveFal(input.brandId);
      const apiKey = firstNonEmpty(input.falKey, resolved?.apiKey);
      if (apiKey === null) {
        throw notConfigured('FAL', 'Falta la API key de fal.ai.');
      }
      const result = await this.fal.verify({ apiKey });
      return { valid: true, provider: 'FAL', detail: result.detail };
    }

    const config = await this.resolveR2(input);
    const result = await this.r2.verify(config);
    return { valid: true, provider: 'R2', detail: result.detail };
  }

  private async resolveR2(input: VerifyAiProviderInput): Promise<R2Config> {
    const resolved = await this.resolver.resolveR2(input.brandId);
    const accountId = firstNonEmpty(input.r2AccountId, resolved?.accountId);
    const accessKeyId = firstNonEmpty(
      input.r2AccessKeyId,
      resolved?.accessKeyId,
    );
    const secretAccessKey = firstNonEmpty(
      input.r2SecretAccessKey,
      resolved?.secretAccessKey,
    );
    const bucket = firstNonEmpty(input.r2Bucket, resolved?.bucket);
    const publicBaseUrl = stripTrailingSlash(
      firstNonEmpty(input.r2PublicBaseUrl, resolved?.publicBaseUrl),
    );
    const endpoint = stripTrailingSlash(
      firstNonEmpty(input.r2Endpoint, resolved?.endpoint) ??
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
      throw notConfigured(
        'R2',
        'Faltan credenciales de R2 (access key, secret, bucket, URL pública o endpoint).',
      );
    }
    if (resolved !== null && resolved.maxUploadBytes <= 0) {
      throw notConfigured(
        'R2',
        'R2_MAX_UPLOAD_BYTES debe ser un entero positivo.',
      );
    }

    return {
      accountId,
      accessKeyId,
      secretAccessKey,
      bucket,
      publicBaseUrl,
      endpoint,
      maxUploadBytes: resolved?.maxUploadBytes ?? 0,
    };
  }
}

function notConfigured(
  provider: AiSettingsProvider,
  message: string,
): AiSettingsVerificationError {
  return new AiSettingsVerificationError(
    provider,
    'AI_SETTINGS_NOT_CONFIGURED',
    message,
  );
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
