import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  BrandNotFoundError,
  MediaPromptTooLongError,
} from '../../../shared/errors.js';
import {
  BRANDS_REPOSITORY,
  type BrandsRepository,
} from '../../brand/domain/ports/brands.repository.js';
import type {
  GenerationAspectRatio,
  GenerationFormat,
  GenerationMediaType,
} from '../domain/generated-content.entity.js';
import {
  MEDIA_GENERATOR,
  type MediaGenerator,
} from '../domain/ports/media-generator.port.js';
import {
  MEDIA_STORAGE,
  type MediaStorage,
} from '../domain/ports/media-storage.port.js';
import {
  buildMediaPrompt,
  MAX_VIDEO_PROMPT_CHARS,
} from './build-media-prompt.js';

/** Entrada del paso de media: marca, prompt editable y destino. */
export interface GenerateMediaInput {
  readonly brandId: string;
  readonly prompt: string;
  readonly mediaType: GenerationMediaType;
  readonly format?: GenerationFormat;
  /** Duración del video en segundos (3–15); por defecto 5. */
  readonly duration?: number;
  /** Relación de aspecto; por defecto 9:16 en REEL y 1:1 en el resto. */
  readonly aspectRatio?: GenerationAspectRatio;
  /** Indicaciones de lo que el video debe evitar. */
  readonly negativePrompt?: string;
}

export interface GenerateMediaResult {
  /** URL pública en R2 lista para persistirse en la publicación. */
  readonly url: string;
  readonly key: string;
  readonly model: string;
  readonly contentType: string;
  readonly mediaType: GenerationMediaType;
}

const EXTENSION_BY_CONTENT_TYPE: Readonly<Record<string, string>> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
};

function extensionFor(
  contentType: string,
  mediaType: GenerationMediaType,
): string {
  const normalized = contentType.split(';')[0]?.trim().toLowerCase() ?? '';
  return (
    EXTENSION_BY_CONTENT_TYPE[normalized] ??
    (mediaType === 'VIDEO' ? 'mp4' : 'jpg')
  );
}

/**
 * Paso independiente de generación de media: fal.ai produce el archivo y se
 * copia al almacenamiento propio. No crea ni modifica publicaciones; el
 * cliente decide cuándo asociar la URL devuelta.
 */
@Injectable()
export class GenerateMediaUseCase {
  constructor(
    @Inject(MEDIA_GENERATOR) private readonly mediaGenerator: MediaGenerator,
    @Inject(MEDIA_STORAGE) private readonly mediaStorage: MediaStorage,
    @Inject(BRANDS_REPOSITORY) private readonly brands: BrandsRepository,
  ) {}

  /**
   * Valida la configuración de almacenamiento sin llamar a la red. Se expone
   * para que el orquestador pueda fallar antes de gastar texto.
   */
  async assertReady(brandId: string): Promise<void> {
    await this.mediaStorage.assertConfigured(brandId);
  }

  async execute(input: GenerateMediaInput): Promise<GenerateMediaResult> {
    await this.assertReady(input.brandId);
    return this.generate(input);
  }

  /** Genera y sube sin repetir el preflight (lo usa el agente ya validado). */
  async generate(input: GenerateMediaInput): Promise<GenerateMediaResult> {
    const brand = await this.brands.findById(input.brandId);
    if (brand === null) {
      throw new BrandNotFoundError(input.brandId);
    }

    const aspectRatio: GenerationAspectRatio =
      input.aspectRatio ?? (input.format === 'REEL' ? '9:16' : '1:1');

    const prompt = buildMediaPrompt({
      brand,
      prompt: input.prompt,
      mediaType: input.mediaType,
      format: input.format,
      duration: input.duration,
      aspectRatio,
      negativePrompt: input.negativePrompt,
    });
    if (input.mediaType === 'VIDEO' && prompt.length > MAX_VIDEO_PROMPT_CHARS) {
      throw new MediaPromptTooLongError(MAX_VIDEO_PROMPT_CHARS, prompt.length);
    }

    const media = await this.mediaGenerator.generate({
      brandId: input.brandId,
      prompt,
      mediaType: input.mediaType,
      aspectRatio,
      ...(input.duration === undefined ? {} : { duration: input.duration }),
      ...(input.negativePrompt === undefined
        ? {}
        : { negativePrompt: input.negativePrompt }),
    });

    const key = `brands/${input.brandId}/publications/${randomUUID()}.${extensionFor(
      media.contentType,
      input.mediaType,
    )}`;
    const url = await this.mediaStorage.uploadFromUrl({
      brandId: input.brandId,
      sourceUrl: media.url,
      contentType: media.contentType,
      key,
    });

    return {
      url,
      key,
      model: media.model,
      contentType: media.contentType,
      mediaType: input.mediaType,
    };
  }
}
