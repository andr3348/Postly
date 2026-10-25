import type {
  AnalyticsInsightContent,
  StoredAnalyticsInsight,
} from '../../../../src/modules/analytics/domain/analytics-insight.entity.js';
import type {
  AnalyticsInsightRepository,
  SaveAnalyticsInsightInput,
} from '../../../../src/modules/analytics/domain/ports/analytics-insight.repository.js';

export const BASE_INSIGHT: AnalyticsInsightContent = {
  headline: 'Facebook lidera el engagement',
  summary:
    'Facebook concentra más interacciones que Instagram con menos impresiones. Conviene replicar allí el contenido que mejor funciona.',
  recommendations: [
    'Prioriza Facebook para las próximas piezas de la marca.',
    'Revisa el copy de Instagram para elevar su tasa de interacción.',
    'Publica una variante del contenido con mejor engagement en Instagram.',
  ],
};

export function storedInsight(
  input: SaveAnalyticsInsightInput,
  generatedAt = input.generatedAt,
): StoredAnalyticsInsight {
  return {
    brandId: input.brandId,
    headline: input.content.headline,
    summary: input.content.summary,
    recommendations: [...input.content.recommendations],
    dataHash: input.dataHash,
    model: input.model,
    tokensUsed: input.tokensUsed,
    generatedAt,
  };
}

export function stubAnalyticsInsightRepository(
  overrides: Partial<AnalyticsInsightRepository> = {},
): AnalyticsInsightRepository {
  return {
    findByBrand: async () => null,
    save: async (input) => storedInsight(input),
    ...overrides,
  };
}
