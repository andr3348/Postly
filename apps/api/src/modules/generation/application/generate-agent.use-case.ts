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

/** Entrada del modo agente: marca + brief + red y formato destino. */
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
 * Modo agente: orquesta texto → media → borrador persistido. Es el atajo
 * encadenado para integraciones/producción; la UI usa los pasos separados.
 * El DRAFT lo crea el backend dentro del mismo request para que un refresh
 * del cliente no pierda la media ya generada.
 */
@Injectable()
export class GenerateAgentUseCase {
  constructor(
    private readonly generateText: GenerateTextUseCase,
    private readonly generateMedia: GenerateMediaUseCase,
    private readonly createPublication: CreatePublicationUseCase,
  ) {}

  async execute(input: GenerateAgentInput): Promise<Publication> {
    // Preflight sin red: no gastar texto ni media si R2 está mal configurado.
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
      throw new AiGenerationInvalidResponseError({
        code: 'GEMINI_INVALID_RESPONSE',
        message:
          'La IA no devolvió ninguna variante de texto. Vuelve a intentarlo.',
        retryable: true,
        model: generated.model,
      });
    }

    const media = await this.generateMedia.generate({
      brandId: input.brandId,
      prompt:
        variant.mediaPrompt.trim() === '' ? variant.copy : variant.mediaPrompt,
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
