import { BrandNotFoundError } from '../../../../src/shared/errors.js';
import { GenerateTextUseCase } from '../../../../src/modules/generation/application/generate-text.use-case.js';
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
