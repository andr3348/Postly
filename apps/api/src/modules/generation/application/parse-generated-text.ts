import { z } from 'zod';
import {
  AiGenerationInvalidResponseError,
  AiGenerationRejectedError,
} from '../../../shared/errors.js';
import { OUT_OF_SCOPE_REFUSAL_ES } from '../../../shared/ai-prompt-guardrails.js';
import type {
  GeneratedContent,
  GenerationMode,
} from '../domain/generated-content.entity.js';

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
  mediaPrompt: z.string().trim().max(4000).default(''),
  altText: z.string().trim().max(1000).default(''),
});

const ideasResponseSchema = z.object({
  ideas: z.array(ideaSchema).min(1).max(5),
  reply: z.string().trim().min(1).max(600).optional(),
});

const refusalSchema = z.object({
  refusal: z.string().trim().min(1).max(600),
});


const variantsResponseSchema = z.object({
  variants: z.array(variantSchema).min(1).max(5),
});

const briefResponseSchema = z.object({
  brief: z.string().trim().min(1).max(2000),
});

/** Parses and validates the JSON returned by Gemini. */
export function parseGeneratedText(
  mode: GenerationMode,
  text: string,
  model?: string,
): GeneratedContent {
  const json = extractJson(text, model);

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw invalidResponse('no era JSON válido', model);
  }

  const refusal = refusalSchema.safeParse(parsed);
  if (refusal.success) {
    throw new AiGenerationRejectedError({
      code: 'GEMINI_SAFETY_BLOCKED',
      message: refusal.data.refusal || OUT_OF_SCOPE_REFUSAL_ES,
      retryable: false,
      model,
    });
  }

  if (mode === 'IDEAS') {
    const result = ideasResponseSchema.safeParse(parsed);
    if (!result.success) {
      throw invalidResponse('no contenía ideas válidas', model);
    }
    return {
      ideas: result.data.ideas,
      ...(result.data.reply === undefined ? {} : { reply: result.data.reply }),
    };
  }

  if (mode === 'BRIEF') {
    const result = briefResponseSchema.safeParse(parsed);
    if (!result.success) {
      throw invalidResponse('no contenía un brief válido', model);
    }
    return { brief: result.data.brief };
  }

  const result = variantsResponseSchema.safeParse(parsed);
  if (!result.success) {
    throw invalidResponse('no contenía variantes válidas', model);
  }
  return { variants: result.data.variants };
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
    message: `Gemini devolvió una respuesta inválida: ${detail}. Vuelve a intentarlo.`,
    retryable: true,
    model,
  });
}
