import type { Brand } from '../../brand/domain/brand.entity.js';
import type {
  GenerationAspectRatio,
  GenerationFormat,
  GenerationMediaType,
} from '../domain/generated-content.entity.js';

export interface BuildMediaPromptInput {
  readonly brand: Brand;
  readonly prompt: string;
  readonly mediaType: GenerationMediaType;
  readonly format?: GenerationFormat;
  /** Duración del video en segundos; por defecto 5. */
  readonly duration?: number;
  /** Relación de aspecto explícita; si falta se deriva del formato. */
  readonly aspectRatio?: GenerationAspectRatio;
  /** Indicaciones de lo que el video debe evitar. */
  readonly negativePrompt?: string;
}

/**
 * Builds the final prompt received by fal.ai. The editable brief is preserved
 * but wrapped with brand visual identity and concrete technical rules so the
 * piece does not depend on a short or generic sentence.
 */
export function buildMediaPrompt(input: BuildMediaPromptInput): string {
  const { brand, mediaType, format } = input;
  const brief = input.prompt.trim();
  const durationSeconds = input.duration ?? 5;
  const aspectRatio = input.aspectRatio ?? (format === 'REEL' ? '9:16' : '1:1');
  const aspectRatioLabel = aspectRatioLabelFor(aspectRatio);
  const negativeDirection =
    input.negativePrompt?.replace(/\s+/g, ' ').trim() ?? '';
  const outputKind =
    mediaType === 'VIDEO'
      ? `A ${durationSeconds}-second social media video`
      : 'A social media photograph';

  const brandContext = [
    `Brand: ${brand.name}.`,
    `Tone: ${brand.aiTone}.`,
    `Audience: ${brand.aiTargetAudience?.trim() || 'General social media audience'}.`,
    `Brand voice: ${brand.aiBrandVoice?.trim() || 'Clear, credible, and consistent with the brand'}.`,
    `Visual identity: ${
      brand.visualStyle?.trim() ||
      'Clean, modern, intentional, and aligned with the brand voice'
    }.`,
    `Brand palette: ${
      brand.brandColors.length > 0
        ? brand.brandColors.join(', ')
        : 'Use a restrained, brand-consistent palette with one clear accent color'
    }.`,
  ];

  const craft =
    mediaType === 'VIDEO'
      ? [
          'Video direction:',
          `- Format: ${aspectRatioLabel}, ${durationSeconds} seconds, one clear visual idea.`,
          ...(negativeDirection === ''
            ? []
            : [`- Avoid: ${negativeDirection}`]),
          '- Build a short sequence with an opening hook, one main action, and a clean final frame.',
          '- Specify camera movement (push in, pan, orbit, tracking, or locked-off), pacing, and subject motion.',
          '- Keep motion smooth and readable; avoid rapid cuts, flashing, or chaotic camera work.',
          '- Leave intentional negative space and a stable area for caption overlays.',
        ]
      : [
          'Image direction:',
          `- Format: ${aspectRatioLabel}.`,
          '- Describe a concrete subject, environment, pose or product interaction, and composition.',
          '- Specify camera angle or lens feel, depth of field, lighting direction, and surface/material details.',
          '- Use the brand palette as an intentional part of the scene, not as a flat color filter.',
          '- Compose with clean negative space for a caption overlay.',
        ];

  const guardrails = [
    'Guardrails:',
    '- Photorealistic or polished commercial art direction unless the creative brief explicitly asks for another medium.',
    '- Do not render words, letters, logos, watermarks, UI elements, or fake brand marks inside the artwork.',
    '- Avoid deformed hands, extra limbs, distorted faces, duplicate products, clutter, low resolution, and muddy lighting.',
    '- Do not invent prices, dates, promotions, testimonials, results, or guarantees.',
  ];

  return [
    `${outputKind} for ${brand.name}.`,
    '',
    'Brand context (use as art direction, not as text to render):',
    ...brandContext,
    '',
    `Creative brief: ${brief}`,
    '',
    ...craft,
    '',
    ...guardrails,
  ].join('\n');
}

function aspectRatioLabelFor(aspectRatio: GenerationAspectRatio): string {
  switch (aspectRatio) {
    case '16:9':
      return '16:9 horizontal';
    case '9:16':
      return '9:16 vertical';
    case '1:1':
      return '1:1 square';
  }
}
