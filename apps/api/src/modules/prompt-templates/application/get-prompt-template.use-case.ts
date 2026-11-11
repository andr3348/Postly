import { Inject, Injectable } from '@nestjs/common';
import { PromptTemplateNotFoundError } from '../../../shared/errors.js';
import type { PromptTemplate } from '../domain/prompt-template.entity.js';
import {
  PROMPT_TEMPLATES_REPOSITORY,
  type PromptTemplatesRepository,
} from '../domain/ports/prompt-templates.repository.js';

@Injectable()
export class GetPromptTemplateUseCase {
  constructor(
    @Inject(PROMPT_TEMPLATES_REPOSITORY)
    private readonly templates: PromptTemplatesRepository,
  ) {}

  async execute(id: string): Promise<PromptTemplate> {
    const template = await this.templates.findById(id);
    if (template === null) {
      throw new PromptTemplateNotFoundError(id);
    }
    return template;
  }
}
