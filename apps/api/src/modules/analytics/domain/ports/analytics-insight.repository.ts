import type {
  AnalyticsInsightContent,
  StoredAnalyticsInsight,
} from '../analytics-insight.entity.js';

export interface SaveAnalyticsInsightInput {
  readonly brandId: string;
  readonly content: AnalyticsInsightContent;
  readonly dataHash: string;
  readonly model: string;
  readonly tokensUsed: number | null;
  readonly generatedAt: Date;
}

/** Cache persistente de Insights IA. Un registro vigente por marca. */
export interface AnalyticsInsightRepository {
  findByBrand(brandId: string): Promise<StoredAnalyticsInsight | null>;
  save(input: SaveAnalyticsInsightInput): Promise<StoredAnalyticsInsight>;
}

export const ANALYTICS_INSIGHT_REPOSITORY: unique symbol = Symbol(
  'AnalyticsInsightRepository',
);
