import { BrandNotFoundError } from '../../../../src/shared/errors.js';
import { UpdateBrandAiSettingsUseCase } from '../../../../src/modules/ai-settings/application/update-brand-ai-settings.use-case.js';
import type { BrandAiSettingsWithSecrets } from '../../../../src/modules/ai-settings/domain/brand-ai-settings.entity.js';
import type { BrandAiSettingsRepository } from '../../../../src/modules/ai-settings/domain/ports/brand-ai-settings.repository.js';
import type { AiConfigResolver } from '../../../../src/modules/ai-settings/domain/ports/ai-config.resolver.js';
import type { BrandsRepository } from '../../../../src/modules/brand/domain/ports/brands.repository.js';

const STORED: BrandAiSettingsWithSecrets = {
  brandId: 'brand-1',
  geminiApiKey: 'secret',
  geminiTextModel: 'gemini-3.8-flash',
  geminiTextFallbackModel: null,
  falKey: 'fal-secret',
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
  hasGeminiApiKey: true,
  hasFalKey: true,
  hasR2SecretAccessKey: false,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

function setup(options: { brandExists?: boolean } = {}) {
  const brands = {
    findById: vi.fn().mockResolvedValue(
      (options.brandExists ?? true)
        ? { id: 'brand-1', name: 'Marca' }
        : null,
    ),
  } as unknown as BrandsRepository;
  const settings = {
    findByBrandId: vi.fn().mockResolvedValue(STORED),
    upsert: vi.fn().mockResolvedValue(STORED),
  } as unknown as BrandAiSettingsRepository;
  const resolver = {
    resolveGemini: vi.fn(),
    resolveOpenAiCompatible: vi.fn(),
    resolveFal: vi.fn(),
    resolveR2: vi.fn(),
    invalidate: vi.fn(),
  } as unknown as AiConfigResolver;

  return {
    useCase: new UpdateBrandAiSettingsUseCase(brands, settings, resolver),
    settings,
    resolver,
  };
}

describe('UpdateBrandAiSettingsUseCase', () => {
  it('guarda los cambios, invalida la caché y no devuelve secretos', async () => {
    const { useCase, settings, resolver } = setup();

    const result = await useCase.execute({
      brandId: 'brand-1',
      geminiApiKey: 'nueva-key',
    });

    expect(settings.upsert).toHaveBeenCalledWith('brand-1', {
      geminiApiKey: 'nueva-key',
    });
    expect(resolver.invalidate).toHaveBeenCalledWith('brand-1');
    expect(result).toMatchObject({
      brandId: 'brand-1',
      hasGeminiApiKey: true,
      hasFalKey: true,
    });
    expect(result).not.toHaveProperty('geminiApiKey');
    expect(result).not.toHaveProperty('falKey');
  });

  it('rechaza una marca inexistente sin tocar la DB', async () => {
    const { useCase, settings } = setup({ brandExists: false });

    await expect(
      useCase.execute({ brandId: 'brand-404' }),
    ).rejects.toBeInstanceOf(BrandNotFoundError);
    expect(settings.upsert).not.toHaveBeenCalled();
  });
});
