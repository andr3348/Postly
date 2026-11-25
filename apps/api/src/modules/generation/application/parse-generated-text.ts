import { z } from 'zod';
import { AiGenerationInvalidResponseError } from '../../../shared/errors.js';
import { rejectOutOfScope } from '../../../shared/ai-refusal.js';
import type {
  GeneratedContent,
  GenerationMode,
} from '../domain/generated-content.entity.js';
import type { LlmTextProvider } from '../domain/ports/llm-text-generator.port.js';

const ideaSchema = z.object({
  title: z.string().trim().min(1).max(200),
  angle: z.string().trim().min(1).max(600),
  textPlan: z.string().trim().min(1).max(800),
  mediaPlan: z.string().trim().min(1).max(800),
  mediaSource: z.enum(['AI', 'REAL']),
  mediaRationale: z.string().trim().min(1).max(500),
  objective: z.string().trim().min(1).max(600),
  suggestedFormat: z.string().trim().max(50).default('FEED'),
});

const variantSchema = z.object({
  title: z.string().trim().min(1).max(200),
  copy: z.string().trim().min(1).max(10000),
  hashtags: z.array(z.string().trim().max(100)).max(30).default([]),
  cta: z.string().trim().max(800).default(''),
  mediaPrompt: z.string().trim().min(1).max(4000),
  altText: z.string().trim().max(1000).default(''),
});

const ideasResponseSchema = z.object({
  ideas: z.array(ideaSchema).min(1).max(5),
  reply: z.string().trim().min(1).max(600).optional(),
});

const variantsResponseSchema = z.object({
  variants: z.array(variantSchema).min(1).max(5),
});

const briefResponseSchema = z.object({
  brief: z.string().trim().min(1).max(2000),
});

/** Parses and validates the JSON returned by the configured text provider. */
export function parseGeneratedText(
  mode: GenerationMode,
  text: string,
  model?: string,
  provider?: LlmTextProvider,
): GeneratedContent {
  const json = extractJson(text, model, provider);

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw invalidResponse('no era JSON válido', model, provider);
  }

  rejectOutOfScope(parsed, model, provider);

  if (mode === 'IDEAS') {
    const result = ideasResponseSchema.safeParse(parsed);
    if (!result.success) {
      throw invalidResponse('no contenía ideas válidas', model, provider);
    }
    return {
      ideas: result.data.ideas,
      ...(result.data.reply === undefined ? {} : { reply: result.data.reply }),
    };
  }

  if (mode === 'BRIEF') {
    const result = briefResponseSchema.safeParse(parsed);
    if (!result.success) {
      throw invalidResponse('no contenía un brief válido', model, provider);
    }
    return { brief: result.data.brief };
  }

  const result = variantsResponseSchema.safeParse(parsed);
  if (!result.success) {
    throw invalidResponse('no contenía variantes válidas', model, provider);
  }
  return { variants: result.data.variants };
}

function extractJson(
  text: string,
  model?: string,
  provider?: LlmTextProvider,
): string {
  const trimmed = text.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidate = fenced?.[1]?.trim() ?? trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw invalidResponse('no contenía un objeto JSON', model, provider);
  }
  return candidate.slice(start, end + 1);
}

function invalidResponse(
  detail: string,
  model?: string,
  provider?: LlmTextProvider,
): AiGenerationInvalidResponseError {
  const isOpenAiCompatible = provider === 'OPENAI_COMPATIBLE';
  return new AiGenerationInvalidResponseError({
    code: isOpenAiCompatible
      ? 'OPENAI_COMPATIBLE_INVALID_RESPONSE'
      : 'GEMINI_INVALID_RESPONSE',
    message: `${
      isOpenAiCompatible ? 'El proveedor de respaldo de IA' : 'Gemini'
    } devolvió una respuesta inválida: ${detail}. Vuelve a intentarlo.`,
    retryable: true,
    model,
    provider: isOpenAiCompatible ? 'OPENAI_COMPATIBLE' : 'GEMINI',
  });
}
