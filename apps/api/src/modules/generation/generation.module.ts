import { Module } from '@nestjs/common';
import {
  AI_CONFIG_RESOLVER,
  type AiConfigResolver,
} from '../ai-settings/domain/ports/ai-config.resolver.js';
import { AiSettingsModule } from '../ai-settings/ai-settings.module.js';
import { BrandModule } from '../brand/brand.module.js';
import { PromptTemplatesModule } from '../prompt-templates/prompt-templates.module.js';
import { PublicationsModule } from '../publications/publications.module.js';
import { GenerateAgentUseCase } from './application/generate-agent.use-case.js';
import { GenerateMediaUseCase } from './application/generate-media.use-case.js';
import { GenerateTextUseCase } from './application/generate-text.use-case.js';
import { LLM_TEXT_GENERATOR } from './domain/ports/llm-text-generator.port.js';
import { MEDIA_GENERATOR } from './domain/ports/media-generator.port.js';
import { MEDIA_STORAGE } from './domain/ports/media-storage.port.js';
import { FalMediaGenerator } from './infrastructure/fal-media.generator.js';
import { FallbackTextGenerator } from './infrastructure/fallback-text.generator.js';
import { GeminiTextGenerator } from './infrastructure/gemini-text.generator.js';
import { OpenAiCompatibleTextGenerator } from './infrastructure/openai-compatible-text.generator.js';
import { R2MediaStorage } from './infrastructure/r2-media.storage.js';
import { GenerationController } from './presentation/generation.controller.js';

/**
 * Generación de contenido con IA: pasos separados de texto y media
 * (stateless) más el modo agente que los encadena y persiste el borrador.
 * Depende de PublicationsModule para reusar el alta de borradores.
 *
 * Los adaptadores de media se arman con `useFactory` para que sus hooks de
 * test (fetch/cliente S3/sleep) no entren en los metadatos de DI.
 */
@Module({
  imports: [
    AiSettingsModule,
    BrandModule,
    PromptTemplatesModule,
    PublicationsModule,
  ],
  controllers: [GenerationController],
  providers: [
    GenerateTextUseCase,
    GenerateMediaUseCase,
    GenerateAgentUseCase,
    GeminiTextGenerator,
    OpenAiCompatibleTextGenerator,
    { provide: LLM_TEXT_GENERATOR, useClass: FallbackTextGenerator },
    {
      provide: MEDIA_GENERATOR,
      useFactory: (resolver: AiConfigResolver) =>
        new FalMediaGenerator(resolver),
      inject: [AI_CONFIG_RESOLVER],
    },
    {
      provide: MEDIA_STORAGE,
      useFactory: (resolver: AiConfigResolver) =>
        new R2MediaStorage(resolver),
      inject: [AI_CONFIG_RESOLVER],
    },
  ],
  // Analytics usa el mismo adaptador para interpretar sus agregados.
  exports: [LLM_TEXT_GENERATOR, MEDIA_STORAGE],
})
export class GenerationModule {}
