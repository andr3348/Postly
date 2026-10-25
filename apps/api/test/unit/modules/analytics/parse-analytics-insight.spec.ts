import { AiGenerationInvalidResponseError } from '../../../../src/shared/errors.js';
import { parseAnalyticsInsight } from '../../../../src/modules/analytics/application/parse-analytics-insight.js';
import { BASE_INSIGHT } from './test-stubs.js';

describe('parseAnalyticsInsight', () => {
  it('accepts the structured JSON and tolerates markdown fences', () => {
    const parsed = parseAnalyticsInsight(
      `\`\`\`json\n${JSON.stringify(BASE_INSIGHT)}\n\`\`\``,
      'gemini-test',
    );

    expect(parsed).toEqual(BASE_INSIGHT);
  });

  it('rejects a response without exactly three recommendations', () => {
    expect(() =>
      parseAnalyticsInsight(
        JSON.stringify({ ...BASE_INSIGHT, recommendations: ['solo una'] }),
        'gemini-test',
      ),
    ).toThrow(AiGenerationInvalidResponseError);
  });

  it('rejects text that is not JSON', () => {
    expect(() => parseAnalyticsInsight('no es json', 'gemini-test')).toThrow(
      AiGenerationInvalidResponseError,
    );
  });
});
