import { Inject, Injectable } from '@nestjs/common';
import { BrandNotFoundError } from '../../../shared/errors.js';
import type { PromptTemplate } from '../domain/prompt-template.entity.js';
import {
  PROMPT_TEMPLATES_REPOSITORY,
  type PromptTemplatesRepository,
} from '../domain/ports/prompt-templates.repository.js';

@Injectable()
export class ListPromptTemplatesUseCase {
  constructor(
    @Inject(PROMPT_TEMPLATES_REPOSITORY)
    private readonly templates: PromptTemplatesRepository,
  ) {}

  async execute(brandId: string): Promise<PromptTemplate[]> {
    if (!(await this.templates.brandExists(brandId))) {
      throw new BrandNotFoundError(brandId);
    }
    return this.templates.findManyByBrand(brandId);
  }
}
