import { BrandNotFoundError } from '../../../../src/shared/errors.js';
import { GenerateTextUseCase } from '../../../../src/modules/generation/application/generate-text.use-case.js';
import type { LlmTextGeneratorInput } from '../../../../src/modules/generation/domain/ports/llm-text-generator.port.js';
import { stubPublicationsRepository } from '../publications/test-stubs.js';
import {
  stubBrandsRepository,
  stubLlmTextGenerator,
  stubPromptTemplatesRepository,
} from './test-stubs.js';

const IDEAS_JSON = JSON.stringify({
  reply: 'Aquí van 3 ideas para gamers.',
  ideas: [
    {
      title: 'Idea',
      angle: 'Ángulo',
      textPlan: 'Mensaje y CTA',
      mediaPlan: 'Foto del producto',
      mediaSource: 'REAL',
      mediaRationale: 'Autenticidad',
      objective: 'Dar a conocer el curso',
      suggestedFormat: 'FEED',
    },
  ],
});

describe('GenerateTextUseCase', () => {
  it('devuelve ideas validadas y metadatos del modelo', async () => {
    const useCase = new GenerateTextUseCase(
      stubBrandsRepository(),
      stubLlmTextGenerator(IDEAS_JSON),
      stubPromptTemplatesRepository(),
      stubPublicationsRepository(),
    );

    const result = await useCase.execute({
      brandId: 'brand-1',
      mode: 'IDEAS',
      prompt: 'Curso de marketing',
    });

    expect(result).toMatchObject({
      model: 'gemini-3.8-flash',
      tokensUsed: 123,
    });
    expect(result.ideas).toHaveLength(1);
    expect(result.ideas[0]).toMatchObject({
      title: 'Idea',
      mediaSource: 'REAL',
    });
    expect(result.reply).toBe('Aquí van 3 ideas para gamers.');
    expect(result.variants).toEqual([]);
  });

  it('devuelve el brief refinado en modo BRIEF sin ideas ni variantes', async () => {
    const useCase = new GenerateTextUseCase(
      stubBrandsRepository(),
      stubLlmTextGenerator(JSON.stringify({ brief: 'Brief refinado' })),
      stubPromptTemplatesRepository(),
      stubPublicationsRepository(),
    );

    const result = await useCase.execute({
      brandId: 'brand-1',
      mode: 'BRIEF',
      prompt: 'Idea elegida: Lanzamiento',
    });

    expect(result.brief).toBe('Brief refinado');
    expect(result.ideas).toEqual([]);
    expect(result.variants).toEqual([]);
  });

  it('pasa el validador al generador y propaga un JSON inválido', async () => {
    const generate = vi.fn(async (input: LlmTextGeneratorInput) => {
      const invalid = {
        model: 'gemini-3.8-flash',
        text: 'esto no es JSON',
        tokensUsed: 1,
        provider: 'GEMINI' as const,
      };
      if (input.validate === undefined) {
        return { ...invalid, text: IDEAS_JSON };
      }
      input.validate(invalid);
      return invalid;
    });
    const useCase = new GenerateTextUseCase(
      stubBrandsRepository(),
      { generate },
      stubPromptTemplatesRepository(),
      stubPublicationsRepository(),
    );

    await expect(
      useCase.execute({
        brandId: 'brand-1',
        mode: 'IDEAS',
        prompt: 'Curso de marketing',
      }),
    ).rejects.toMatchObject({ code: 'GEMINI_INVALID_RESPONSE' });
    expect(generate).toHaveBeenCalledWith(
      expect.objectContaining({ validate: expect.any(Function) }),
    );
  });

  it('lanza BrandNotFoundError si la marca no existe', async () => {
    const useCase = new GenerateTextUseCase(
      stubBrandsRepository({ findById: async () => null }),
      stubLlmTextGenerator(IDEAS_JSON),
      stubPromptTemplatesRepository(),
      stubPublicationsRepository(),
    );

    await expect(
      useCase.execute({ brandId: 'missing', mode: 'IDEAS', prompt: 'Brief' }),
    ).rejects.toBeInstanceOf(BrandNotFoundError);
  });
});
