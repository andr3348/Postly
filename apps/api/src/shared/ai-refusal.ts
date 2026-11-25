import { z } from 'zod';
import { OUT_OF_SCOPE_REFUSAL_ES } from './ai-prompt-guardrails.js';
import {
  AiGenerationRejectedError,
  type AiGenerationProvider,
} from './errors.js';

const refusalSchema = z.object({
  refusal: z.string().trim().min(1),
});

/**
 * Detects the model's out-of-scope refusal shape. The model text is discarded:
 * the API always returns the fixed Spanish refusal, so the message is
 * predictable and cannot be steered by injected instructions.
 */
export function rejectOutOfScope(
  parsed: unknown,
  model?: string,
  provider?: AiGenerationProvider,
): void {
  if (!refusalSchema.safeParse(parsed).success) {
    return;
  }
  throw new AiGenerationRejectedError({
    code: 'AI_OUT_OF_SCOPE',
    message: OUT_OF_SCOPE_REFUSAL_ES,
    retryable: false,
    model,
    provider,
  });
}
