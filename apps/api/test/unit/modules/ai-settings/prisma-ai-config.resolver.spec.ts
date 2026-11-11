import { ConfigService } from '@nestjs/config';
import { PrismaAiConfigResolver } from '../../../../src/modules/ai-settings/infrastructure/prisma-ai-config.resolver.js';
import type { BrandAiSettingsWithSecrets } from '../../../../src/modules/ai-settings/domain/brand-ai-settings.entity.js';
import type {
  BrandAiSettingsRepository,
  UpdateBrandAiSettingsData,
} from '../../../../src/modules/ai-settings/domain/ports/brand-ai-settings.repository.js';

function config(values: Record<string, string | undefined>): ConfigService {
  return {
    get: (key: string) => values[key],
  } as unknown as ConfigService;
}

function stored(
  overrides: Partial<BrandAiSettingsWithSecrets> = {},
): BrandAiSettingsWithSecrets {
  return {
    brandId: 'brand-1',
    geminiApiKey: null,
    geminiTextModel: null,
    geminiTextFallbackModel: null,
    falKey: null,
    falImageModel: null,
    falVideoModel: null,
    falPollIntervalMs: null,
    falTimeoutMs: null,
    r2AccountId: null,
    r2AccessKeyId: null,
    r2SecretAccessKey: null,
    r2Bucket: null,
    r2PublicBaseUrl: null,
    r2Endpoint: null,
    r2MaxUploadBytes: null,
    hasGeminiApiKey: false,
    hasFalKey: false,
    hasR2SecretAccessKey: false,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  };
}

function repository(
  row: BrandAiSettingsWithSecrets | null,
): BrandAiSettingsRepository & {
  readonly findByBrandId: ReturnType<typeof vi.fn>;
} {
  return {
    findByBrandId: vi.fn().mockResolvedValue(row),
    upsert: vi.fn(
      async (_brandId: string, _data: UpdateBrandAiSettingsData) => row,
    ),
  } as unknown as BrandAiSettingsRepository & {
    readonly findByBrandId: ReturnType<typeof vi.fn>;
  };
}

describe('PrismaAiConfigResolver', () => {
  it('prioriza los valores guardados en la DB sobre el entorno', async () => {
    const repo = repository(
      stored({
        geminiApiKey: 'db-key',
        geminiTextModel: 'db-model',
        geminiTextFallbackModel: 'db-fallback',
      }),
    );
    const resolver = new PrismaAiConfigResolver(
      repo,
      config({
        GEMINI_API_KEY: 'env-key',
        GEMINI_TEXT_MODEL: 'env-model',
      }),
    );

    await expect(resolver.resolveGemini('brand-1')).resolves.toEqual({
      apiKey: 'db-key',
      primaryModel: 'db-model',
      fallbackModel: 'db-fallback',
    });
  });

  it('usa el entorno como respaldo cuando la marca no tiene fila', async () => {
    const resolver = new PrismaAiConfigResolver(
      repository(null),
      config({
        GEMINI_API_KEY: 'env-key',
        GEMINI_TEXT_MODEL: 'env-model',
        GEMINI_TEXT_FALLBACK_MODEL: 'env-fallback',
      }),
    );

    await expect(resolver.resolveGemini('brand-1')).resolves.toEqual({
      apiKey: 'env-key',
      primaryModel: 'env-model',
      fallbackModel: 'env-fallback',
    });
  });

  it('devuelve null si no hay clave en DB ni en entorno', async () => {
    const resolver = new PrismaAiConfigResolver(
      repository(null),
      config({}),
    );

    await expect(resolver.resolveGemini('brand-1')).resolves.toBeNull();
    await expect(resolver.resolveFal('brand-1')).resolves.toBeNull();
    await expect(resolver.resolveR2('brand-1')).resolves.toBeNull();
  });

  it('deriva el endpoint de R2 desde el account id guardado', async () => {
    const resolver = new PrismaAiConfigResolver(
      repository(
        stored({
          r2AccountId: 'account-1',
          r2AccessKeyId: 'access',
          r2SecretAccessKey: 'secret',
          r2Bucket: 'bucket',
          r2PublicBaseUrl: 'https://pub.example.com/',
        }),
      ),
      config({}),
    );

    await expect(resolver.resolveR2('brand-1')).resolves.toEqual({
      accountId: 'account-1',
      accessKeyId: 'access',
      secretAccessKey: 'secret',
      bucket: 'bucket',
      publicBaseUrl: 'https://pub.example.com',
      endpoint: 'https://account-1.r2.cloudflarestorage.com',
      maxUploadBytes: 200 * 1024 * 1024,
    });
  });

  it('marca R2_MAX_UPLOAD_BYTES inválido como 0 para fallar rápido', async () => {
    const resolver = new PrismaAiConfigResolver(
      repository(
        stored({
          r2AccountId: 'account-1',
          r2AccessKeyId: 'access',
          r2SecretAccessKey: 'secret',
          r2Bucket: 'bucket',
          r2PublicBaseUrl: 'https://pub.example.com',
        }),
      ),
      config({ R2_MAX_UPLOAD_BYTES: 'no-es-un-numero' }),
    );

    await expect(resolver.resolveR2('brand-1')).resolves.toMatchObject({
      maxUploadBytes: 0,
    });
  });

  it('invalidate vuelve a leer la fila de la marca', async () => {
    const repo = repository(stored({ falKey: 'old-key' }));
    const resolver = new PrismaAiConfigResolver(repo, config({}));

    await resolver.resolveFal('brand-1');
    repo.findByBrandId.mockResolvedValue(stored({ falKey: 'new-key' }));
    resolver.invalidate('brand-1');

    await expect(resolver.resolveFal('brand-1')).resolves.toMatchObject({
      apiKey: 'new-key',
    });
    expect(repo.findByBrandId).toHaveBeenCalledTimes(2);
  });

  it('sin marca resuelve solo desde el entorno', async () => {
    const repo = repository(null);
    const resolver = new PrismaAiConfigResolver(
      repo,
      config({ FAL_KEY: 'env-fal' }),
    );

    await expect(resolver.resolveFal(undefined)).resolves.toMatchObject({
      apiKey: 'env-fal',
    });
    expect(repo.findByBrandId).not.toHaveBeenCalled();
  });
});
