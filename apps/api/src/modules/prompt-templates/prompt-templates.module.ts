import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/prisma/prisma.module.js';
import { CreatePromptTemplateUseCase } from './application/create-prompt-template.use-case.js';
import { DeletePromptTemplateUseCase } from './application/delete-prompt-template.use-case.js';
import { GetPromptTemplateUseCase } from './application/get-prompt-template.use-case.js';
import { ListPromptTemplatesUseCase } from './application/list-prompt-templates.use-case.js';
import { SeedDefaultPromptTemplatesUseCase } from './application/seed-default-prompt-templates.use-case.js';
import { UpdatePromptTemplateUseCase } from './application/update-prompt-template.use-case.js';
import { PROMPT_TEMPLATES_REPOSITORY } from './domain/ports/prompt-templates.repository.js';
import { PrismaPromptTemplatesRepository } from './infrastructure/prisma-prompt-templates.repository.js';
import { PromptTemplatesController } from './presentation/prompt-templates.controller.js';

/**
 * Plantillas de prompt editables por marca. Exporta el puerto y el seed para
 * que BrandModule cree las plantillas base al dar de alta una marca.
 */
@Module({
  imports: [PrismaModule],
  controllers: [PromptTemplatesController],
  providers: [
    ListPromptTemplatesUseCase,
    GetPromptTemplateUseCase,
    CreatePromptTemplateUseCase,
    UpdatePromptTemplateUseCase,
    DeletePromptTemplateUseCase,
    SeedDefaultPromptTemplatesUseCase,
    {
      provide: PROMPT_TEMPLATES_REPOSITORY,
      useClass: PrismaPromptTemplatesRepository,
    },
  ],
  exports: [PROMPT_TEMPLATES_REPOSITORY, SeedDefaultPromptTemplatesUseCase],
})
export class PromptTemplatesModule {}
