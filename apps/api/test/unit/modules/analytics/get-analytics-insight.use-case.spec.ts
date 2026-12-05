import { AiGenerationInvalidResponseError, AnalyticsInsightUnavailableError, BrandNotFoundError } from '../../../../src/shared/errors.js';
import {
  GetAnalyticsInsightUseCase,
  INSIGHT_FORCE_COOLDOWN_MS,
  INSIGHT_MIN_REFRESH_MS,
} from '../../../../src/modules/analytics/application/get-analytics-insight.use-case.js';
import type { GetAnalyticsSummaryUseCase } from '../../../../src/modules/analytics/application/get-analytics-summary.use-case.js';
import type { AnalyticsSummary } from '../../../../src/modules/analytics/domain/analytics-summary.entity.js';
import type { StoredAnalyticsInsight } from '../../../../src/modules/analytics/domain/analytics-insight.entity.js';
import type {
  LlmTextGenerator,
  LlmTextGeneratorInput,
} from '../../../../src/modules/generation/domain/ports/llm-text-generator.port.js';
import { BASE_BRAND, stubBrandsRepository } from '../brand/test-stubs.js';
import {
  BASE_INSIGHT,
  stubAnalyticsInsightRepository,
  storedInsight,
} from './test-stubs.js';

const NOW = new Date('2026-03-01T12:00:00.000Z');

const INSIGHT_JSON = JSON.stringify(BASE_INSIGHT);

const BASE_SUMMARY: AnalyticsSummary = {
  totalPublications: 3,
  byStatus: { PUBLISHED: 2, PARTIAL: 1 },
  totalImpressions: 5000,
  totalInteractions: 250,
  engagementRate: 5,
  byPlatform: [
    {
      platform: 'FACEBOOK',
      targets: 2,
      impressions: 3000,
      interactions: 180,
      engagementRate: 6,
    },
    {
      platform: 'INSTAGRAM',
      targets: 1,
      impressions: 2000,
      interactions: 70,
      engagementRate: 3.5,
    },
  ],
};

function summaryUseCase(getSummary: () => AnalyticsSummary): GetAnalyticsSummaryUseCase {
  return {
    execute: async () => getSummary(),
  } as unknown as GetAnalyticsSummaryUseCase;
}

function generator(text = INSIGHT_JSON): LlmTextGenerator & {
  generate: ReturnType<typeof vi.fn>;
} {
  return {
    generate: vi.fn(async () => ({
      model: 'gemini-test',
      text,
      tokensUsed: 42,
    })),
  } as unknown as LlmTextGenerator & { generate: ReturnType<typeof vi.fn> };
}

describe('GetAnalyticsInsightUseCase', () => {
  it('generates and caches an insight from the aggregated summary', async () => {
    let saved: StoredAnalyticsInsight | null = null;
    const save = vi.fn(async (input) => {
      saved = storedInsight(input);
      return saved;
    });
    const generate = generator();
    const useCase = new GetAnalyticsInsightUseCase(
      stubBrandsRepository({ findById: async () => BASE_BRAND }),
      stubAnalyticsInsightRepository({
        findByBrand: async () => saved,
        save,
      }),
      generate,
      summaryUseCase(() => BASE_SUMMARY),
    );

    const result = await useCase.execute({ brandId: BASE_BRAND.id, now: NOW });

    expect(result).toMatchObject({
      cached: false,
      stale: false,
      model: 'gemini-test',
      generatedAt: NOW,
    });
    expect(result.insight).toEqual(BASE_INSIGHT);
    expect(generate.generate).toHaveBeenCalledTimes(1);
    expect(generate.generate).toHaveBeenCalledWith(
      expect.objectContaining({ mode: 'INSIGHTS' }),
    );
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]?.[0]).toMatchObject({
      brandId: BASE_BRAND.id,
      dataHash: expect.stringMatching(/^[a-f0-9]{64}$/),
      tokensUsed: 42,
    });
  });

  it('returns the cached insight without calling Gemini when data is unchanged', async () => {
    let saved: StoredAnalyticsInsight | null = null;
    const save = vi.fn(async (input) => {
      saved = storedInsight(input);
      return saved;
    });
    const generate = generator();
    const useCase = new GetAnalyticsInsightUseCase(
      stubBrandsRepository({ findById: async () => BASE_BRAND }),
      stubAnalyticsInsightRepository({
        findByBrand: async () => saved,
        save,
      }),
      generate,
      summaryUseCase(() => BASE_SUMMARY),
    );

    await useCase.execute({ brandId: BASE_BRAND.id, now: NOW });
    const cached = await useCase.execute({
      brandId: BASE_BRAND.id,
      now: new Date(NOW.getTime() + 60 * 60_000),
    });

    expect(cached).toMatchObject({ cached: true, stale: false });
    expect(generate.generate).toHaveBeenCalledTimes(1);
  });

  it('marks the cache stale when data changed within the refresh window', async () => {
    let saved: StoredAnalyticsInsight | null = null;
    let currentSummary = BASE_SUMMARY;
    const generate = generator();
    const useCase = new GetAnalyticsInsightUseCase(
      stubBrandsRepository({ findById: async () => BASE_BRAND }),
      stubAnalyticsInsightRepository({
        findByBrand: async () => saved,
        save: async (input) => {
          saved = storedInsight(input);
          return saved;
        },
      }),
      generate,
      summaryUseCase(() => currentSummary),
    );

    await useCase.execute({ brandId: BASE_BRAND.id, now: NOW });
    currentSummary = { ...BASE_SUMMARY, totalImpressions: 6000 };
    saved = {
      ...saved!,
      generatedAt: new Date(NOW.getTime() - 60 * 60_000),
    };

    const result = await useCase.execute({
      brandId: BASE_BRAND.id,
      now: NOW,
    });

    expect(result).toMatchObject({ cached: true, stale: true });
    expect(generate.generate).toHaveBeenCalledTimes(1);
  });

  it('regenerates when data changed and the refresh window expired', async () => {
    let saved: StoredAnalyticsInsight | null = null;
    let currentSummary = BASE_SUMMARY;
    const generate = generator();
    const useCase = new GetAnalyticsInsightUseCase(
      stubBrandsRepository({ findById: async () => BASE_BRAND }),
      stubAnalyticsInsightRepository({
        findByBrand: async () => saved,
        save: async (input) => {
          saved = storedInsight(input);
          return saved;
        },
      }),
      generate,
      summaryUseCase(() => currentSummary),
    );

    await useCase.execute({ brandId: BASE_BRAND.id, now: NOW });
    currentSummary = { ...BASE_SUMMARY, totalImpressions: 6000 };
    saved = {
      ...saved!,
      generatedAt: new Date(NOW.getTime() - INSIGHT_MIN_REFRESH_MS),
    };

    const result = await useCase.execute({
      brandId: BASE_BRAND.id,
      now: NOW,
    });

    expect(result).toMatchObject({ cached: false, stale: false });
    expect(generate.generate).toHaveBeenCalledTimes(2);
  });

  it('applies the cooldown to manual refreshes', async () => {
    let saved: StoredAnalyticsInsight | null = null;
    const generate = generator();
    const useCase = new GetAnalyticsInsightUseCase(
      stubBrandsRepository({ findById: async () => BASE_BRAND }),
      stubAnalyticsInsightRepository({
        findByBrand: async () => saved,
        save: async (input) => {
          saved = storedInsight(input);
          return saved;
        },
      }),
      generate,
      summaryUseCase(() => BASE_SUMMARY),
    );

    await useCase.execute({ brandId: BASE_BRAND.id, now: NOW });
    const result = await useCase.execute({
      brandId: BASE_BRAND.id,
      refresh: true,
      now: new Date(NOW.getTime() + INSIGHT_FORCE_COOLDOWN_MS - 1),
    });

    expect(result).toMatchObject({ cached: true });
    expect(generate.generate).toHaveBeenCalledTimes(1);
  });

  it('rejects brands without metrics instead of spending a Gemini call', async () => {
    const generate = generator();
    const useCase = new GetAnalyticsInsightUseCase(
      stubBrandsRepository({ findById: async () => BASE_BRAND }),
      stubAnalyticsInsightRepository(),
      generate,
      summaryUseCase(() => ({ ...BASE_SUMMARY, byPlatform: [] })),
    );

    await expect(
      useCase.execute({ brandId: BASE_BRAND.id, now: NOW }),
    ).rejects.toBeInstanceOf(AnalyticsInsightUnavailableError);
    expect(generate.generate).not.toHaveBeenCalled();
  });

  it('pasa el validador al generador y propaga un JSON inválido', async () => {
    const generate = vi.fn(async (input: LlmTextGeneratorInput) => {
      const invalid = {
        model: 'gemini-test',
        text: 'esto no es JSON',
        tokensUsed: 1,
        provider: 'GEMINI' as const,
      };
      if (input.validate === undefined) {
        return { ...invalid, text: INSIGHT_JSON };
      }
      input.validate(invalid);
      return invalid;
    });
    const useCase = new GetAnalyticsInsightUseCase(
      stubBrandsRepository({ findById: async () => BASE_BRAND }),
      stubAnalyticsInsightRepository(),
      { generate } as unknown as LlmTextGenerator,
      summaryUseCase(() => BASE_SUMMARY),
    );

    await expect(
      useCase.execute({ brandId: BASE_BRAND.id, now: NOW }),
    ).rejects.toMatchObject({ code: 'GEMINI_INVALID_RESPONSE' });
    expect(generate).toHaveBeenCalledWith(
      expect.objectContaining({ validate: expect.any(Function) }),
    );
  });

  it('rejects an unknown brand', async () => {
    const useCase = new GetAnalyticsInsightUseCase(
      stubBrandsRepository({ findById: async () => null }),
      stubAnalyticsInsightRepository(),
      generator(),
      summaryUseCase(() => BASE_SUMMARY),
    );

    await expect(
      useCase.execute({ brandId: 'missing', now: NOW }),
    ).rejects.toBeInstanceOf(BrandNotFoundError);
  });

  it('serves the cached insight when a refresh returns an out-of-scope refusal', async () => {
    let saved: StoredAnalyticsInsight | null = null;
    const save = vi.fn(async (input) => {
      saved = storedInsight(input);
      return saved;
    });
    const generate = generator();
    const useCase = new GetAnalyticsInsightUseCase(
      stubBrandsRepository({ findById: async () => BASE_BRAND }),
      stubAnalyticsInsightRepository({
        findByBrand: async () => saved,
        save,
      }),
      generate,
      summaryUseCase(() => BASE_SUMMARY),
    );

    await useCase.execute({ brandId: BASE_BRAND.id, now: NOW });
    generate.generate.mockResolvedValueOnce({
      model: 'gemini-test',
      text: JSON.stringify({
        refusal: 'Solo puedo ayudarte con contenido de marketing.',
      }),
      tokensUsed: 1,
    });

    const result = await useCase.execute({
      brandId: BASE_BRAND.id,
      refresh: true,
      now: new Date(NOW.getTime() + INSIGHT_FORCE_COOLDOWN_MS + 1),
    });

    expect(result).toMatchObject({ cached: true, stale: true });
    expect(result.insight).toEqual(BASE_INSIGHT);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('rejects an invalid Gemini response without caching it', async () => {
    const save = vi.fn();
    const useCase = new GetAnalyticsInsightUseCase(
      stubBrandsRepository({ findById: async () => BASE_BRAND }),
      stubAnalyticsInsightRepository({ save }),
      generator('{"headline":"sin recomendaciones"}'),
      summaryUseCase(() => BASE_SUMMARY),
    );

    await expect(
      useCase.execute({ brandId: BASE_BRAND.id, now: NOW }),
    ).rejects.toBeInstanceOf(AiGenerationInvalidResponseError);
    expect(save).not.toHaveBeenCalled();
  });
});
