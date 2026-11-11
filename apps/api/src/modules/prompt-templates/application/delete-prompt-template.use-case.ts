import { Inject, Injectable } from '@nestjs/common';
import { PromptTemplateNotFoundError } from '../../../shared/errors.js';
import {
  PROMPT_TEMPLATES_REPOSITORY,
  type PromptTemplatesRepository,
} from '../domain/ports/prompt-templates.repository.js';

@Injectable()
export class DeletePromptTemplateUseCase {
  constructor(
    @Inject(PROMPT_TEMPLATES_REPOSITORY)
    private readonly templates: PromptTemplatesRepository,
  ) {}

  async execute(id: string): Promise<void> {
    const existing = await this.templates.findById(id);
    if (existing === null) {
      throw new PromptTemplateNotFoundError(id);
    }
    await this.templates.delete(id);
  }
}
