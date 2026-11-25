import { Injectable } from '@nestjs/common';
import { AiGenerationInvalidResponseError } from '../../../shared/errors.js';
import { CreatePublicationUseCase } from '../../publications/application/create-publication.use-case.js';
import type { Publication } from '../../publications/domain/publication.entity.js';
import type {
  GenerationFormat,
  GenerationMediaType,
  GenerationPlatform,
} from '../domain/generated-content.entity.js';
import { buildVariantCopy } from './build-variant-copy.js';
import { GenerateMediaUseCase } from './generate-media.use-case.js';
import { GenerateTextUseCase } from './generate-text.use-case.js';

/** Agent mode input: brand + brief + destination platform and format. */
export interface GenerateAgentInput {
  readonly requesterId: string;
  readonly brandId: string;
  readonly prompt: string;
  readonly platform: GenerationPlatform;
  readonly format: GenerationFormat;
  readonly mediaType?: GenerationMediaType;
  readonly templateId?: string;
}

/**
 * Agent mode: orchestrates text -> media -> persisted draft. It is the chained
 * shortcut for integrations/production; the UI uses the separate steps.
 * The backend creates the DRAFT inside the same request so a client refresh
 * does not lose the already generated media.
 */
@Injectable()
export class GenerateAgentUseCase {
  constructor(
    private readonly generateText: GenerateTextUseCase,
    private readonly generateMedia: GenerateMediaUseCase,
    private readonly createPublication: CreatePublicationUseCase,
  ) {}

  async execute(input: GenerateAgentInput): Promise<Publication> {
    // Preflight without network: do not spend text or media if R2 is misconfigured.
    await this.generateMedia.assertReady(input.brandId);

    const mediaType =
      input.mediaType ?? (input.format === 'REEL' ? 'VIDEO' : 'IMAGE');

    const generated = await this.generateText.execute({
      brandId: input.brandId,
      mode: 'COPY',
      prompt: input.prompt,
      platform: input.platform,
      format: input.format,
      mediaType,
      templateId: input.templateId,
    });

    const variant = generated.variants[0];
    if (variant === undefined) {
      const isOpenAiCompatible = generated.provider === 'OPENAI_COMPATIBLE';
      throw new AiGenerationInvalidResponseError({
        code: isOpenAiCompatible
          ? 'OPENAI_COMPATIBLE_INVALID_RESPONSE'
          : 'GEMINI_INVALID_RESPONSE',
        message:
          'La IA no devolvió ninguna variante de texto. Vuelve a intentarlo.',
        retryable: true,
        model: generated.model,
        provider: generated.provider ?? 'GEMINI',
      });
    }

    const media = await this.generateMedia.generate({
      brandId: input.brandId,
      // The parser rejects an empty mediaPrompt, so we never feed Spanish copy
      // to the image/video model as a fallback.
      prompt: variant.mediaPrompt,
      mediaType,
      format: input.format,
    });

    return this.createPublication.execute({
      brandId: input.brandId,
      userId: input.requesterId,
      originalPrompt: input.prompt,
      title: variant.title,
      copy: buildVariantCopy(variant),
      mediaUrl: media.url,
      mediaType: media.mediaType,
      modelText: generated.model,
      modelMedia: media.model,
      tokensUsed: generated.tokensUsed,
      promptTemplateId: input.templateId,
    });
  }
}
