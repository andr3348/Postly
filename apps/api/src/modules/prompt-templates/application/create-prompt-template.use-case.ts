import { Inject, Injectable } from '@nestjs/common';
import { BrandNotFoundError } from '../../../shared/errors.js';
import type { PromptTemplate } from '../domain/prompt-template.entity.js';
import {
  PROMPT_TEMPLATES_REPOSITORY,
  type CreatePromptTemplateData,
  type PromptTemplatesRepository,
} from '../domain/ports/prompt-templates.repository.js';

export type CreatePromptTemplateInput = CreatePromptTemplateData;

@Injectable()
export class CreatePromptTemplateUseCase {
  constructor(
    @Inject(PROMPT_TEMPLATES_REPOSITORY)
    private readonly templates: PromptTemplatesRepository,
  ) {}

  async execute(input: CreatePromptTemplateInput): Promise<PromptTemplate> {
    if (!(await this.templates.brandExists(input.brandId))) {
      throw new BrandNotFoundError(input.brandId);
    }
    return this.templates.create(input);
  }
}
