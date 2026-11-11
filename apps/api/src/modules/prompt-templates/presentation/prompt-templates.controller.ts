import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../../shared/decorators.js';
import { assertBrandAccess } from '../../../shared/brand-access.js';
import { CreatePromptTemplateUseCase } from '../application/create-prompt-template.use-case.js';
import { DeletePromptTemplateUseCase } from '../application/delete-prompt-template.use-case.js';
import { GetPromptTemplateUseCase } from '../application/get-prompt-template.use-case.js';
import { ListPromptTemplatesUseCase } from '../application/list-prompt-templates.use-case.js';
import { SeedDefaultPromptTemplatesUseCase } from '../application/seed-default-prompt-templates.use-case.js';
import { UpdatePromptTemplateUseCase } from '../application/update-prompt-template.use-case.js';
import {
  createPromptTemplateSchema,
  type CreatePromptTemplateDto,
  listPromptTemplatesSchema,
  type ListPromptTemplatesDto,
  seedDefaultPromptTemplatesSchema,
  type SeedDefaultPromptTemplatesDto,
  updatePromptTemplateSchema,
  type UpdatePromptTemplateDto,
} from './schemas/prompt-template.schema.js';

/**
 * Plantillas de prompt por marca. Cualquier usuario con acceso a la marca
 * puede administrarlas; la autorización de marca se valida en cada ruta.
 */
@Controller({ path: 'prompt-templates', version: '1' })
export class PromptTemplatesController {
  constructor(
    private readonly listTemplates: ListPromptTemplatesUseCase,
    private readonly getTemplate: GetPromptTemplateUseCase,
    private readonly createTemplate: CreatePromptTemplateUseCase,
    private readonly updateTemplate: UpdatePromptTemplateUseCase,
    private readonly deleteTemplate: DeletePromptTemplateUseCase,
    private readonly seedDefaults: SeedDefaultPromptTemplatesUseCase,
  ) {}

  @Get()
  list(
    @Query({ schema: listPromptTemplatesSchema }) query: ListPromptTemplatesDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    assertBrandAccess(user, query.brandId);
    return this.listTemplates.execute(query.brandId);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body({ schema: createPromptTemplateSchema }) body: CreatePromptTemplateDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    assertBrandAccess(user, body.brandId);
    return this.createTemplate.execute(body);
  }

  @Post('seed-defaults')
  @HttpCode(HttpStatus.CREATED)
  seed(
    @Body({ schema: seedDefaultPromptTemplatesSchema })
    body: SeedDefaultPromptTemplatesDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    assertBrandAccess(user, body.brandId);
    return this.seedDefaults.execute(body.brandId);
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body({ schema: updatePromptTemplateSchema }) body: UpdatePromptTemplateDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const existing = await this.getTemplate.execute(id);
    assertBrandAccess(user, existing.brandId);
    return this.updateTemplate.execute({ id, ...body });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    const existing = await this.getTemplate.execute(id);
    assertBrandAccess(user, existing.brandId);
    await this.deleteTemplate.execute(id);
  }
}
