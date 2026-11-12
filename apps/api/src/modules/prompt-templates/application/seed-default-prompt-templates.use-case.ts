import { Inject, Injectable } from '@nestjs/common';
import { BrandNotFoundError } from '../../../shared/errors.js';
import { DEFAULT_PROMPT_TEMPLATES } from '../domain/default-prompt-templates.js';
import type { PromptTemplate } from '../domain/prompt-template.entity.js';
import {
  PROMPT_TEMPLATES_REPOSITORY,
  type PromptTemplatesRepository,
} from '../domain/ports/prompt-templates.repository.js';

/**
 * Crea las plantillas base de una marca. Es idempotente: si la marca ya tiene
 * alguna plantilla (incluidas las creadas a mano), no inserta nada.
 */
@Injectable()
export class SeedDefaultPromptTemplatesUseCase {
  constructor(
    @Inject(PROMPT_TEMPLATES_REPOSITORY)
    private readonly templates: PromptTemplatesRepository,
  ) {}

  async execute(brandId: string): Promise<PromptTemplate[]> {
    if (!(await this.templates.brandExists(brandId))) {
      throw new BrandNotFoundError(brandId);
    }
    const existing = await this.templates.countByBrand(brandId);
    if (existing > 0) {
      return [];
    }

    const created: PromptTemplate[] = [];
    for (const [index, template] of DEFAULT_PROMPT_TEMPLATES.entries()) {
      created.push(
        await this.templates.create({
          ...template,
          brandId,
          sortOrder: index,
        }),
      );
    }
    return created;
  }
}
