import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../../shared/decorators.js';
import { assertBrandAccess } from '../../../shared/brand-access.js';
import { InvalidMediaUploadError } from '../../../shared/errors.js';
import { UploadMediaUseCase } from '../application/upload-media.use-case.js';
import {
  uploadQuerySchema,
  type UploadQueryDto,
} from './schemas/upload.schema.js';

const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;
const UPLOAD_TMP_DIR = join(tmpdir(), 'postly-uploads');
mkdirSync(UPLOAD_TMP_DIR, { recursive: true });

interface UploadedFile {
  readonly path: string;
  readonly size: number;
  readonly originalname: string;
}

/**
 * Subida multipart autenticada. El archivo se escribe temporalmente en disco,
 * se valida por contenido y se sube a R2; el temporal se borra en el caso de
 * uso. No se aceptan URLs del cliente para este flujo.
 */
@Controller('uploads')
export class UploadsController {
  constructor(private readonly upload: UploadMediaUseCase) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileInterceptor('file', {
      dest: UPLOAD_TMP_DIR,
      limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    }),
  )
  uploadFile(
    @UploadedFile() file: UploadedFile | undefined,
    @Query({ schema: uploadQuerySchema }) query: UploadQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (file === undefined) {
      throw new InvalidMediaUploadError(
        'Adjunta un archivo para subir a R2.',
      );
    }
    if (query.brandId !== undefined) {
      assertBrandAccess(user, query.brandId);
    }
    return this.upload.execute({
      kind: query.kind,
      brandId: user.brandId ?? query.brandId,
      file: {
        path: file.path,
        size: file.size,
        originalName: file.originalname,
      },
    });
  }
}
