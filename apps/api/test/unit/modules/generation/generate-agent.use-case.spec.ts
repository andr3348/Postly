import { GenerateAgentUseCase } from '../../../../src/modules/generation/application/generate-agent.use-case.js';
import { GenerateMediaUseCase } from '../../../../src/modules/generation/application/generate-media.use-case.js';
import { GenerateTextUseCase } from '../../../../src/modules/generation/application/generate-text.use-case.js';
import type { MediaGenerator } from '../../../../src/modules/generation/domain/ports/media-generator.port.js';
import type { MediaStorage } from '../../../../src/modules/generation/domain/ports/media-storage.port.js';
import { CreatePublicationUseCase } from '../../../../src/modules/publications/application/create-publication.use-case.js';
import { AiGenerationUnavailableError } from '../../../../src/shared/errors.js';
import {
  stubBrandsRepository as stubPublicationBrands,
  stubPublicationsRepository,
} from '../publications/test-stubs.js';
import {
  stubBrandsRepository as stubGenerationBrands,
  stubLlmTextGenerator,
  stubPromptTemplatesRepository,
} from './test-stubs.js';

const VARIANT = {
  title: 'Lanzamiento',
  copy: 'Copy del lanzamiento',
  hashtags: ['Marketing', '#Pymes'],
  cta: 'Agenda tu llamada',
  mediaPrompt: 'Video del lanzamiento',
  altText: 'Equipo celebrando',
};

function variantsText(variant: Record<string, string | string[]>): string {
  return JSON.stringify({ variants: [variant] });
}

function buildUseCase(variant = VARIANT) {
  const generateText = new GenerateTextUseCase(
    stubGenerationBrands(),
    stubLlmTextGenerator(variantsText(variant)),
    stubPromptTemplatesRepository(),
    stubPublicationsRepository(),
  );
  const generate = vi.fn().mockResolvedValue({
    url: 'https://fal.test/media.mp4',
    model: 'fal-ai/kling-video/v3/turbo/standard/text-to-video',
    contentType: 'video/mp4',
  });
  const uploadFromUrl = vi
    .fn()
    .mockResolvedValue('https://cdn.test/publications/media.mp4');
  const assertConfigured = vi.fn();
  const generateMedia = new GenerateMediaUseCase(
    { generate } as MediaGenerator,
    { assertConfigured, uploadFromUrl } as unknown as MediaStorage,
    stubGenerationBrands(),
  );
  const useCase = new GenerateAgentUseCase(
    generateText,
    generateMedia,
    new CreatePublicationUseCase(
      stubPublicationsRepository(),
      stubPublicationBrands(),
      stubPromptTemplatesRepository(),
    ),
  );

  return { useCase, generate, uploadFromUrl, assertConfigured };
}

describe('GenerateAgentUseCase', () => {
  it('genera texto y video, copia la media a R2 y crea el borrador', async () => {
    const { useCase, generate, uploadFromUrl, assertConfigured } =
      buildUseCase();

    const publication = await useCase.execute({
      requesterId: 'user-1',
      brandId: 'brand-1',
      prompt: 'Lanzamiento de primavera',
      platform: 'INSTAGRAM',
      format: 'REEL',
    });

    expect(assertConfigured).toHaveBeenCalledWith('brand-1');
    expect(generate).toHaveBeenCalledWith({
      brandId: 'brand-1',
      prompt: expect.stringContaining('Video del lanzamiento'),
      mediaType: 'VIDEO',
      aspectRatio: '9:16',
    });
    expect(uploadFromUrl).toHaveBeenCalledWith({
      brandId: 'brand-1',
      sourceUrl: 'https://fal.test/media.mp4',
      contentType: 'video/mp4',
      key: expect.stringMatching(
        /^brands\/brand-1\/publications\/[0-9a-f-]{36}\.mp4$/,
      ),
    });
    expect(publication).toMatchObject({
      status: 'DRAFT',
      brandId: 'brand-1',
      title: 'Lanzamiento',
      copy: 'Copy del lanzamiento\n\n#Marketing #Pymes',
      mediaUrl: 'https://cdn.test/publications/media.mp4',
      mediaType: 'VIDEO',
      modelText: 'gemini-3.8-flash',
      modelMedia: 'fal-ai/kling-video/v3/turbo/standard/text-to-video',
      tokensUsed: 123,
    });
  });

  it('rechaza una variante sin mediaPrompt en vez de enviar copy español a fal', async () => {
    const { useCase, generate, uploadFromUrl, assertConfigured } = buildUseCase({
      ...VARIANT,
      mediaPrompt: '',
    });

    await expect(
      useCase.execute({
        requesterId: 'user-1',
        brandId: 'brand-1',
        prompt: 'Post de feed',
        platform: 'LINKEDIN',
        format: 'FEED',
      }),
    ).rejects.toMatchObject({
      code: 'GEMINI_INVALID_RESPONSE',
      retryable: true,
    });

    expect(assertConfigured).toHaveBeenCalledWith('brand-1');
    expect(generate).not.toHaveBeenCalled();
    expect(uploadFromUrl).not.toHaveBeenCalled();
  });

  it('respeta un mediaType explícito (VIDEO en FEED)', async () => {
    const { useCase, generate } = buildUseCase();

    await useCase.execute({
      requesterId: 'user-1',
      brandId: 'brand-1',
      prompt: 'Post de feed',
      platform: 'FACEBOOK',
      format: 'FEED',
      mediaType: 'VIDEO',
    });

    expect(generate).toHaveBeenCalledWith({
      brandId: 'brand-1',
      prompt: expect.stringContaining('Video del lanzamiento'),
      mediaType: 'VIDEO',
      aspectRatio: '1:1',
    });
  });

  it('falla con GEMINI_INVALID_RESPONSE cuando el texto no trae variantes', async () => {
    const generateText = {
      execute: async () => ({
        model: 'gemini-3.8-flash',
        tokensUsed: null,
        ideas: [],
        variants: [],
      }),
    } as unknown as GenerateTextUseCase;
    const generate = vi.fn();
    const uploadFromUrl = vi.fn();
    const useCase = new GenerateAgentUseCase(
      generateText,
      new GenerateMediaUseCase(
        { generate } as unknown as MediaGenerator,
        {
          assertConfigured: vi.fn(),
          uploadFromUrl,
        } as unknown as MediaStorage,
        stubGenerationBrands(),
      ),
      {} as CreatePublicationUseCase,
    );

    await expect(
      useCase.execute({
        requesterId: 'user-1',
        brandId: 'brand-1',
        prompt: 'Brief',
        platform: 'FACEBOOK',
        format: 'FEED',
      }),
    ).rejects.toMatchObject({
      code: 'GEMINI_INVALID_RESPONSE',
      retryable: true,
    });
    expect(generate).not.toHaveBeenCalled();
    expect(uploadFromUrl).not.toHaveBeenCalled();
  });

  it('falla antes de Gemini/fal si R2 no está configurado', async () => {
    const execute = vi.fn();
    const generate = vi.fn();
    const uploadFromUrl = vi.fn();
    const assertConfigured = vi.fn(() => {
      throw new AiGenerationUnavailableError({
        code: 'R2_NOT_CONFIGURED',
        provider: 'R2',
        message: 'R2 no configurado',
        retryable: false,
      });
    });
    const useCase = new GenerateAgentUseCase(
      { execute } as unknown as GenerateTextUseCase,
      new GenerateMediaUseCase(
        { generate } as unknown as MediaGenerator,
        { assertConfigured, uploadFromUrl } as unknown as MediaStorage,
        stubGenerationBrands(),
      ),
      {} as CreatePublicationUseCase,
    );

    await expect(
      useCase.execute({
        requesterId: 'user-1',
        brandId: 'brand-1',
        prompt: 'Brief',
        platform: 'FACEBOOK',
        format: 'FEED',
      }),
    ).rejects.toMatchObject({
      code: 'R2_NOT_CONFIGURED',
      provider: 'R2',
      retryable: false,
    });

    expect(assertConfigured).toHaveBeenCalledWith('brand-1');
    expect(execute).not.toHaveBeenCalled();
    expect(generate).not.toHaveBeenCalled();
    expect(uploadFromUrl).not.toHaveBeenCalled();
  });
});
