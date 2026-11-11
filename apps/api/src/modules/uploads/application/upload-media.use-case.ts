import { createReadStream } from 'node:fs';
import { unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { fileTypeFromFile } from 'file-type';
import {
  BrandNotFoundError,
  InvalidMediaUploadError,
  MediaUploadTooLargeError,
} from '../../../shared/errors.js';
import {
  BRANDS_REPOSITORY,
  type BrandsRepository,
} from '../../brand/domain/ports/brands.repository.js';
import {
  MEDIA_STORAGE,
  type MediaStorage,
} from '../../generation/domain/ports/media-storage.port.js';

export type MediaUploadKind = 'brand-logo' | 'publication-media';
export type UploadedMediaType = 'IMAGE' | 'VIDEO';

export interface UploadMediaFile {
  readonly path: string;
  readonly size: number;
  readonly originalName: string;
}

export interface UploadMediaInput {
  readonly kind: MediaUploadKind;
  readonly brandId?: string;
  readonly file: UploadMediaFile;
}

export interface UploadMediaResult {
  readonly url: string;
  readonly key: string;
  readonly contentType: string;
  readonly mediaType: UploadedMediaType;
}

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'webp', 'gif']);
const VIDEO_EXTENSIONS = new Set(['mp4', 'mov', 'webm']);

const MAX_BRAND_LOGO_BYTES = 5 * 1024 * 1024;
const MAX_PUBLICATION_IMAGE_BYTES = 25 * 1024 * 1024;
const MAX_PUBLICATION_VIDEO_BYTES = 100 * 1024 * 1024;

/**
 * Subida de archivos manuales (logo de marca o media de publicación) a R2.
 *
 * El archivo llega por multipart a un directorio temporal; se valida el tipo
 * real por magic bytes (no solo el `mimetype` del navegador), se sube por
 * stream y se borra el temporal. La URL pública devuelta es la que se guarda
 * en `Brand.logoUrl` o `Publication.mediaUrl`.
 */
@Injectable()
export class UploadMediaUseCase {
  constructor(
    @Inject(BRANDS_REPOSITORY) private readonly brands: BrandsRepository,
    @Inject(MEDIA_STORAGE) private readonly storage: MediaStorage,
  ) {}

  async execute(input: UploadMediaInput): Promise<UploadMediaResult> {
    try {
      if (input.brandId !== undefined) {
        const brand = await this.brands.findById(input.brandId);
        if (brand === null) {
          throw new BrandNotFoundError(input.brandId);
        }
      }

      if (input.file.size <= 0) {
        throw new InvalidMediaUploadError('El archivo está vacío.');
      }

      const detected = await fileTypeFromFile(input.file.path).catch(
        () => undefined,
      );
      if (detected === undefined) {
        throw new InvalidMediaUploadError(
          'No pudimos reconocer el archivo. Usa una imagen o video válido.',
        );
      }

      const mediaType: UploadedMediaType = detected.mime.startsWith('video/')
        ? 'VIDEO'
        : 'IMAGE';

      if (input.kind === 'brand-logo') {
        if (!IMAGE_EXTENSIONS.has(detected.ext)) {
          throw new InvalidMediaUploadError(
            'El logo debe ser PNG, JPG, WebP o GIF.',
          );
        }
        if (input.file.size > MAX_BRAND_LOGO_BYTES) {
          throw new MediaUploadTooLargeError(
            'El logo no puede superar los 5 MB.',
          );
        }
      } else {
        const allowed =
          IMAGE_EXTENSIONS.has(detected.ext) ||
          VIDEO_EXTENSIONS.has(detected.ext);
        if (!allowed) {
          throw new InvalidMediaUploadError(
            'La media debe ser una imagen (PNG/JPG/WebP/GIF) o un video (MP4/MOV/WebM).',
          );
        }
        const maxBytes =
          mediaType === 'VIDEO'
            ? MAX_PUBLICATION_VIDEO_BYTES
            : MAX_PUBLICATION_IMAGE_BYTES;
        if (input.file.size > maxBytes) {
          throw new MediaUploadTooLargeError(
            mediaType === 'VIDEO'
              ? 'El video no puede superar los 100 MB.'
              : 'La imagen no puede superar los 25 MB.',
          );
        }
      }

      const key = buildKey(input.kind, input.brandId, detected.ext);
      const url = await this.storage.uploadFromStream({
        brandId: input.brandId ?? null,
        body: createReadStream(input.file.path),
        contentType: detected.mime,
        contentLength: input.file.size,
        key,
      });

      return {
        url,
        key,
        contentType: detected.mime,
        mediaType,
      };
    } finally {
      // Render free tiene filesystem efímero; no acumular temporales.
      await unlink(input.file.path).catch(() => undefined);
    }
  }
}

function buildKey(
  kind: MediaUploadKind,
  brandId: string | undefined,
  extension: string,
): string {
  const now = new Date();
  const folder = `${now.getUTCFullYear()}/${String(
    now.getUTCMonth() + 1,
  ).padStart(2, '0')}`;
  const prefix =
    kind === 'brand-logo'
      ? brandId === undefined
        ? 'brands/logos'
        : `brands/${brandId}/logo`
      : brandId === undefined
        ? 'publications/uploads'
        : `brands/${brandId}/publications`;
  return `${prefix}/${folder}/${randomUUID()}.${extension}`;
}
