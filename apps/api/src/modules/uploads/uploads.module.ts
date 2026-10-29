import { Module } from '@nestjs/common';
import { BrandModule } from '../brand/brand.module.js';
import { GenerationModule } from '../generation/generation.module.js';
import { UploadMediaUseCase } from './application/upload-media.use-case.js';
import { UploadsController } from './presentation/uploads.controller.js';

/** Subida de archivos manuales a R2 (logos y media de publicaciones). */
@Module({
  imports: [BrandModule, GenerationModule],
  controllers: [UploadsController],
  providers: [UploadMediaUseCase],
})
export class UploadsModule {}
