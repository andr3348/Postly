import {
  AiGenerationInvalidResponseError,
  AiGenerationRejectedError,
} from '../../../../src/shared/errors.js';
import { parseAnalyticsInsight } from '../../../../src/modules/analytics/application/parse-analytics-insight.js';
import { OUT_OF_SCOPE_REFUSAL_ES } from '../../../../src/shared/ai-prompt-guardrails.js';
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

  it('attributes invalid JSON to the OpenAI-compatible fallback', () => {
    try {
      parseAnalyticsInsight(
        'no es json',
        'backup-model',
        'OPENAI_COMPATIBLE',
      );
    } catch (error) {
      expect(error).toMatchObject({
        code: 'OPENAI_COMPATIBLE_INVALID_RESPONSE',
        provider: 'OPENAI_COMPATIBLE',
        retryable: true,
        model: 'backup-model',
      });
      return;
    }
    throw new Error('Expected an invalid response error');
  });

  it('turns an out-of-scope refusal into a visible non-retryable error', () => {
    expect(() =>
      parseAnalyticsInsight(
        JSON.stringify({
          refusal:
            'Solo puedo ayudarte con contenido de marketing para Postly.',
        }),
        'gemini-test',
      ),
    ).toThrow(AiGenerationRejectedError);

    try {
      parseAnalyticsInsight(
        JSON.stringify({ refusal: 'x'.repeat(2000) }),
        'gemini-test',
      );
    } catch (error) {
      expect(error).toMatchObject({
        code: 'AI_OUT_OF_SCOPE',
        message: OUT_OF_SCOPE_REFUSAL_ES,
        retryable: false,
        model: 'gemini-test',
      });
      return;
    }
    throw new Error('Se esperaba un rechazo visible');
  });
});
