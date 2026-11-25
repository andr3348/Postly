import { AiSettingsVerificationError } from '../../../../src/shared/errors.js';
import { VerifyAiProviderUseCase } from '../../../../src/modules/ai-settings/application/verify-ai-provider.use-case.js';
import type { AiConfigResolver } from '../../../../src/modules/ai-settings/domain/ports/ai-config.resolver.js';
import type {
  FalVerifier,
  GeminiVerifier,
  R2Verifier,
} from '../../../../src/modules/ai-settings/domain/ports/ai-provider-verifier.js';
import type { BrandsRepository } from '../../../../src/modules/brand/domain/ports/brands.repository.js';

function setup(
  options: {
    gemini?: Awaited<ReturnType<AiConfigResolver['resolveGemini']>>;
    fal?: Awaited<ReturnType<AiConfigResolver['resolveFal']>>;
    r2?: Awaited<ReturnType<AiConfigResolver['resolveR2']>>;
  } = {},
) {
  const resolver = {
    resolveGemini: vi.fn().mockResolvedValue(options.gemini ?? null),
    resolveOpenAiCompatible: vi.fn().mockResolvedValue(null),
    resolveFal: vi.fn().mockResolvedValue(options.fal ?? null),
    resolveR2: vi.fn().mockResolvedValue(options.r2 ?? null),
    invalidate: vi.fn(),
  } as unknown as AiConfigResolver;
  const gemini = {
    verify: vi.fn().mockResolvedValue({ detail: 'gemini-3.8-flash' }),
  } as unknown as GeminiVerifier;
  const fal = {
    verify: vi.fn().mockResolvedValue({ detail: null }),
  } as unknown as FalVerifier;
  const r2 = {
    verify: vi.fn().mockResolvedValue({ detail: 'bucket' }),
  } as unknown as R2Verifier;
  const brands = {
    findById: vi.fn().mockResolvedValue({ id: 'brand-1' }),
  } as unknown as BrandsRepository;

  return {
    useCase: new VerifyAiProviderUseCase(brands, resolver, gemini, fal, r2),
    gemini,
    fal,
    r2,
  };
}

describe('VerifyAiProviderUseCase', () => {
  it('prueba Gemini con las credenciales enviadas sin guardar', async () => {
    const { useCase, gemini } = setup();

    const result = await useCase.execute({
      brandId: 'brand-1',
      provider: 'GEMINI',
      geminiApiKey: 'typed-key',
      geminiTextModel: 'gemini-3.8-flash',
    });

    expect(gemini.verify).toHaveBeenCalledWith({
      apiKey: 'typed-key',
      model: 'gemini-3.8-flash',
    });
    expect(result).toEqual({
      valid: true,
      provider: 'GEMINI',
      detail: 'gemini-3.8-flash',
    });
  });

  it('completa Gemini con la configuración resuelta si faltan campos', async () => {
    const { useCase, gemini } = setup({
      gemini: {
        apiKey: 'stored-key',
        primaryModel: 'stored-model',
        fallbackModel: 'stored-fallback',
      },
    });

    await useCase.execute({ brandId: 'brand-1', provider: 'GEMINI' });

    expect(gemini.verify).toHaveBeenCalledWith({
      apiKey: 'stored-key',
      model: 'stored-model',
    });
  });

  it('falla si no hay credenciales utilizables', async () => {
    const { useCase } = setup();

    await expect(
      useCase.execute({ brandId: 'brand-1', provider: 'FAL' }),
    ).rejects.toMatchObject({
      name: 'AiSettingsVerificationError',
      code: 'AI_SETTINGS_NOT_CONFIGURED',
      provider: 'FAL',
    } satisfies Partial<AiSettingsVerificationError>);
  });

  it('valida R2 combinando credenciales nuevas y guardadas', async () => {
    const { useCase, r2 } = setup({
      r2: {
        accountId: 'account-1',
        accessKeyId: 'stored-access',
        secretAccessKey: 'stored-secret',
        bucket: 'stored-bucket',
        publicBaseUrl: 'https://pub.example.com',
        endpoint: 'https://account-1.r2.cloudflarestorage.com',
        maxUploadBytes: 1024,
      },
    });

    const result = await useCase.execute({
      brandId: 'brand-1',
      provider: 'R2',
      r2AccessKeyId: 'typed-access',
    });

    expect(r2.verify).toHaveBeenCalledWith({
      accountId: 'account-1',
      accessKeyId: 'typed-access',
      secretAccessKey: 'stored-secret',
      bucket: 'stored-bucket',
      publicBaseUrl: 'https://pub.example.com',
      endpoint: 'https://account-1.r2.cloudflarestorage.com',
      maxUploadBytes: 1024,
    });
    expect(result).toEqual({ valid: true, provider: 'R2', detail: 'bucket' });
  });

  it('no valida R2 si falta la URL pública', async () => {
    const { useCase, r2 } = setup({
      r2: {
        accountId: 'account-1',
        accessKeyId: 'stored-access',
        secretAccessKey: 'stored-secret',
        bucket: 'stored-bucket',
        publicBaseUrl: '',
        endpoint: 'https://account-1.r2.cloudflarestorage.com',
        maxUploadBytes: 1024,
      },
    });

    await expect(
      useCase.execute({ brandId: 'brand-1', provider: 'R2' }),
    ).rejects.toMatchObject({
      code: 'AI_SETTINGS_NOT_CONFIGURED',
      provider: 'R2',
    });
    expect(r2.verify).not.toHaveBeenCalled();
  });

  it('no valida R2 si el límite de subida es inválido', async () => {
    const { useCase, r2 } = setup({
      r2: {
        accountId: 'account-1',
        accessKeyId: 'stored-access',
        secretAccessKey: 'stored-secret',
        bucket: 'stored-bucket',
        publicBaseUrl: 'https://pub.example.com',
        endpoint: 'https://account-1.r2.cloudflarestorage.com',
        maxUploadBytes: 0,
      },
    });

    await expect(
      useCase.execute({ brandId: 'brand-1', provider: 'R2' }),
    ).rejects.toMatchObject({
      code: 'AI_SETTINGS_NOT_CONFIGURED',
      provider: 'R2',
    });
    expect(r2.verify).not.toHaveBeenCalled();
  });
});
