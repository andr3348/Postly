import { Inject, Injectable } from '@nestjs/common';
import { PromptTemplateNotFoundError } from '../../../shared/errors.js';
import type { PromptTemplate } from '../domain/prompt-template.entity.js';
import {
  PROMPT_TEMPLATES_REPOSITORY,
  type PromptTemplatesRepository,
  type UpdatePromptTemplateData,
} from '../domain/ports/prompt-templates.repository.js';

export interface UpdatePromptTemplateInput extends UpdatePromptTemplateData {
  readonly id: string;
}

@Injectable()
export class UpdatePromptTemplateUseCase {
  constructor(
    @Inject(PROMPT_TEMPLATES_REPOSITORY)
    private readonly templates: PromptTemplatesRepository,
  ) {}

  async execute(input: UpdatePromptTemplateInput): Promise<PromptTemplate> {
    const existing = await this.templates.findById(input.id);
    if (existing === null) {
      throw new PromptTemplateNotFoundError(input.id);
    }
    const { id, ...data } = input;
    return this.templates.update(id, data);
  }
}
