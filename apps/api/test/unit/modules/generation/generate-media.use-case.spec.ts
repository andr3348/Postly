import { GenerateMediaUseCase } from '../../../../src/modules/generation/application/generate-media.use-case.js';
import type { MediaGenerator } from '../../../../src/modules/generation/domain/ports/media-generator.port.js';
import type { MediaStorage } from '../../../../src/modules/generation/domain/ports/media-storage.port.js';
import {
  AiGenerationUnavailableError,
  BrandNotFoundError,
  MediaPromptTooLongError,
} from '../../../../src/shared/errors.js';
import { BASE_BRAND, stubBrandsRepository } from './test-stubs.js';

function buildUseCase() {
  const generate = vi.fn().mockResolvedValue({
    url: 'https://fal.test/media.mp4',
    model: 'fal-ai/kling-video/v3/turbo/standard/text-to-video',
    contentType: 'video/mp4',
  });
  const uploadFromUrl = vi
    .fn()
    .mockResolvedValue('https://cdn.test/publications/media.mp4');
  const assertConfigured = vi.fn().mockResolvedValue(undefined);
  const useCase = new GenerateMediaUseCase(
    { generate } as MediaGenerator,
    { assertConfigured, uploadFromUrl } as unknown as MediaStorage,
    stubBrandsRepository(),
  );

  return { useCase, generate, uploadFromUrl, assertConfigured };
}

describe('GenerateMediaUseCase', () => {
  it('genera video 9:16 con contexto de marca, lo sube a R2 y devuelve la URL pública', async () => {
    const { useCase, generate, uploadFromUrl, assertConfigured } =
      buildUseCase();

    const result = await useCase.execute({
      brandId: 'brand-1',
      prompt: 'Video del lanzamiento',
      mediaType: 'VIDEO',
      format: 'REEL',
    });

    expect(assertConfigured).toHaveBeenCalledWith('brand-1');
    expect(generate).toHaveBeenCalledWith({
      brandId: 'brand-1',
      prompt: expect.stringContaining('Video del lanzamiento'),
      mediaType: 'VIDEO',
      aspectRatio: '9:16',
    });
    const generatedPrompt = generate.mock.calls[0]?.[0]?.prompt as string;
    expect(generatedPrompt).not.toContain(BASE_BRAND.name);
    expect(generatedPrompt).toContain(BASE_BRAND.brandColors[0]);
    expect(generatedPrompt).toContain(BASE_BRAND.visualStyle);
    expect(generatedPrompt).toContain('9:16 vertical');
    expect(generatedPrompt).toContain('Do not render words');
    expect(uploadFromUrl).toHaveBeenCalledWith({
      brandId: 'brand-1',
      sourceUrl: 'https://fal.test/media.mp4',
      contentType: 'video/mp4',
      key: expect.stringMatching(
        /^brands\/brand-1\/publications\/[0-9a-f-]{36}\.mp4$/,
      ),
    });
    expect(result).toMatchObject({
      url: 'https://cdn.test/publications/media.mp4',
      model: 'fal-ai/kling-video/v3/turbo/standard/text-to-video',
      contentType: 'video/mp4',
      mediaType: 'VIDEO',
    });
  });

  it('rechaza el prompt final si supera el límite del modelo', async () => {
    const { useCase, generate, uploadFromUrl } = buildUseCase();

    await expect(
      useCase.execute({
        brandId: 'brand-1',
        prompt: 'x'.repeat(4_000),
        mediaType: 'VIDEO',
        format: 'FEED',
      }),
    ).rejects.toBeInstanceOf(MediaPromptTooLongError);
    expect(generate).not.toHaveBeenCalled();
    expect(uploadFromUrl).not.toHaveBeenCalled();
  });

  it('aplica duración, aspecto y prompt negativo configurados para video', async () => {
    const { useCase, generate } = buildUseCase();

    await useCase.execute({
      brandId: 'brand-1',
      prompt: 'Teaser del curso',
      mediaType: 'VIDEO',
      format: 'FEED',
      duration: 12,
      aspectRatio: '16:9',
      negativePrompt: 'texto, logos',
    });

    expect(generate).toHaveBeenCalledWith({
      brandId: 'brand-1',
      prompt: expect.stringContaining('Teaser del curso'),
      mediaType: 'VIDEO',
      aspectRatio: '16:9',
      duration: 12,
      negativePrompt: 'texto, logos',
    });
    const generatedPrompt = generate.mock.calls[0]?.[0]?.prompt as string;
    expect(generatedPrompt).toContain('A 12-second social media video');
    expect(generatedPrompt).toContain('16:9 horizontal');
    expect(generatedPrompt).toContain('Avoid: texto, logos');
  });

  it('usa 1:1 para feed y la extensión según el content type', async () => {
    const generate = vi.fn().mockResolvedValue({
      url: 'https://fal.test/media.jpg',
      model: 'fal-ai/flux/schnell',
      contentType: 'image/jpeg',
    });
    const uploadFromUrl = vi
      .fn()
      .mockResolvedValue('https://cdn.test/publications/media.jpg');
    const useCase = new GenerateMediaUseCase(
      { generate } as MediaGenerator,
      {
        assertConfigured: vi.fn().mockResolvedValue(undefined),
        uploadFromUrl,
      } as unknown as MediaStorage,
      stubBrandsRepository(),
    );

    await useCase.execute({
      brandId: 'brand-1',
      prompt: 'Foto de producto',
      mediaType: 'IMAGE',
    });

    expect(generate).toHaveBeenCalledWith({
      brandId: 'brand-1',
      prompt: expect.stringContaining('Foto de producto'),
      mediaType: 'IMAGE',
      aspectRatio: '1:1',
    });
    const generatedPrompt = generate.mock.calls[0]?.[0]?.prompt as string;
    expect(generatedPrompt).not.toContain(BASE_BRAND.name);
    expect(generatedPrompt).toContain('1:1 square');
    expect(uploadFromUrl).toHaveBeenCalledWith({
      brandId: 'brand-1',
      sourceUrl: 'https://fal.test/media.jpg',
      contentType: 'image/jpeg',
      key: expect.stringMatching(
        /^brands\/brand-1\/publications\/[0-9a-f-]{36}\.jpg$/,
      ),
    });
  });

  it('falla antes de llamar a fal si R2 no está configurado', async () => {
    const generate = vi.fn();
    const uploadFromUrl = vi.fn();
    const assertConfigured = vi.fn().mockRejectedValue(
      new AiGenerationUnavailableError({
        code: 'R2_NOT_CONFIGURED',
        provider: 'R2',
        message: 'R2 no configurado',
        retryable: false,
      }),
    );
    const useCase = new GenerateMediaUseCase(
      { generate } as unknown as MediaGenerator,
      {
        assertConfigured,
        uploadFromUrl,
      } as unknown as MediaStorage,
      stubBrandsRepository(),
    );

    await expect(
      useCase.execute({
        brandId: 'brand-1',
        prompt: 'Foto',
        mediaType: 'IMAGE',
      }),
    ).rejects.toMatchObject({
      code: 'R2_NOT_CONFIGURED',
      provider: 'R2',
      retryable: false,
    });

    expect(assertConfigured).toHaveBeenCalledWith('brand-1');
    expect(generate).not.toHaveBeenCalled();
    expect(uploadFromUrl).not.toHaveBeenCalled();
  });

  it('falla si la marca no existe antes de llamar a fal', async () => {
    const generate = vi.fn();
    const uploadFromUrl = vi.fn();
    const useCase = new GenerateMediaUseCase(
      { generate } as unknown as MediaGenerator,
      {
        assertConfigured: vi.fn().mockResolvedValue(undefined),
        uploadFromUrl,
      } as unknown as MediaStorage,
      stubBrandsRepository({ findById: async () => null }),
    );

    await expect(
      useCase.execute({
        brandId: 'missing-brand',
        prompt: 'Foto',
        mediaType: 'IMAGE',
      }),
    ).rejects.toBeInstanceOf(BrandNotFoundError);

    expect(generate).not.toHaveBeenCalled();
    expect(uploadFromUrl).not.toHaveBeenCalled();
  });
});
