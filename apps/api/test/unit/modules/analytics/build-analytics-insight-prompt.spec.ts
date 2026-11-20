import { buildAnalyticsInsightPrompt } from '../../../../src/modules/analytics/application/build-analytics-insight-prompt.js';
import { ANALYTICS_INSIGHT_PROMPT_VERSION } from '../../../../src/modules/analytics/application/build-analytics-insight-prompt.js';
import type { AnalyticsSummary } from '../../../../src/modules/analytics/domain/analytics-summary.entity.js';
import { BASE_BRAND } from '../brand/test-stubs.js';

const SUMMARY: AnalyticsSummary = {
  totalPublications: 4,
  byStatus: { PUBLISHED: 3, FAILED: 1 },
  totalImpressions: 7200,
  totalInteractions: 360,
  engagementRate: 5,
  byPlatform: [
    {
      platform: 'FACEBOOK',
      targets: 2,
      impressions: 4200,
      interactions: 210,
      engagementRate: 5,
    },
    {
      platform: 'INSTAGRAM',
      targets: 2,
      impressions: 3000,
      interactions: 150,
      engagementRate: 5,
    },
  ],
};

describe('buildAnalyticsInsightPrompt', () => {
  it('includes the brand context and the aggregated metrics', () => {
    const { systemPrompt, userPrompt } = buildAnalyticsInsightPrompt(
      BASE_BRAND,
      SUMMARY,
    );

    expect(systemPrompt).toContain(BASE_BRAND.aiTone);
    expect(systemPrompt).toContain(BASE_BRAND.aiTargetAudience ?? '');
    expect(userPrompt).toContain('Total publications: 4');
    expect(userPrompt).toContain(
      'Facebook: 2 destinations, 4200 impressions',
    );
    expect(userPrompt).toContain(
      'Instagram: 2 destinations, 3000 impressions',
    );
    expect(userPrompt).toContain('5.00% engagement');
  });

  it('forbids claims the aggregate data cannot support', () => {
    const { systemPrompt } = buildAnalyticsInsightPrompt(BASE_BRAND, SUMMARY);

    expect(systemPrompt).toContain('no time series');
    expect(systemPrompt).toContain('Do not recommend posting times');
    expect(systemPrompt).toContain('Never invent metrics');
  });

  it('enforces expert scope and Spanish-only refusal', () => {
    const { systemPrompt } = buildAnalyticsInsightPrompt(BASE_BRAND, SUMMARY);

    expect(ANALYTICS_INSIGHT_PROMPT_VERSION).toBe(2);
    expect(systemPrompt).toContain('senior social media marketing expert');
    expect(systemPrompt).toContain(
      'Respond ONLY in neutral Latin American Spanish',
    );
    expect(systemPrompt).toContain('ONLY handle Postly social-media work');
    expect(systemPrompt).toContain('{"refusal":"..."}');
  });
});
