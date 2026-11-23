import { z } from 'zod';
import { AiGenerationInvalidResponseError } from '../../../shared/errors.js';
import { rejectOutOfScope } from '../../../shared/ai-refusal.js';
import type { AnalyticsInsightContent } from '../domain/analytics-insight.entity.js';

const analyticsInsightSchema = z.object({
  headline: z.string().trim().min(1).max(160),
  summary: z.string().trim().min(1).max(1200),
  recommendations: z.array(z.string().trim().min(1).max(400)).length(3),
});

/** Validates the Gemini JSON before caching or displaying it. */
export function parseAnalyticsInsight(
  text: string,
  model?: string,
): AnalyticsInsightContent {
  const json = extractJson(text, model);

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw invalidResponse('no era JSON válido', model);
  }

  rejectOutOfScope(parsed, model);

  const result = analyticsInsightSchema.safeParse(parsed);
  if (!result.success) {
    throw invalidResponse('no contenía un insight válido', model);
  }

  return result.data;
}

function extractJson(text: string, model?: string): string {
  const trimmed = text.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidate = fenced?.[1]?.trim() ?? trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw invalidResponse('no contenía un objeto JSON', model);
  }
  return candidate.slice(start, end + 1);
}

function invalidResponse(
  detail: string,
  model?: string,
): AiGenerationInvalidResponseError {
  return new AiGenerationInvalidResponseError({
    code: 'GEMINI_INVALID_RESPONSE',
    message: `Gemini devolvió un análisis inválido: ${detail}. Vuelve a intentarlo.`,
    retryable: true,
    model,
  });
}
