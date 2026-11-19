import { Inject, Injectable } from '@nestjs/common';
import {
  BrandNotFoundError,
  PromptTemplateNotFoundError,
} from '../../../shared/errors.js';
import {
  BRANDS_REPOSITORY,
  type BrandsRepository,
} from '../../brand/domain/ports/brands.repository.js';
import {
  PROMPT_TEMPLATES_REPOSITORY,
  type PromptTemplatesRepository,
} from '../../prompt-templates/domain/ports/prompt-templates.repository.js';
import type { PromptTemplate } from '../../prompt-templates/domain/prompt-template.entity.js';
import { buildBrandPrompt } from './build-brand-prompt.js';
import { parseGeneratedText } from './parse-generated-text.js';
import type {
  GenerateTextInput,
  GenerateTextResult,
} from '../domain/generated-content.entity.js';
import {
  LLM_TEXT_GENERATOR,
  type LlmTextGenerator,
} from '../domain/ports/llm-text-generator.port.js';

@Injectable()
export class GenerateTextUseCase {
  constructor(
    @Inject(BRANDS_REPOSITORY) private readonly brands: BrandsRepository,
    @Inject(LLM_TEXT_GENERATOR) private readonly generator: LlmTextGenerator,
    @Inject(PROMPT_TEMPLATES_REPOSITORY)
    private readonly promptTemplates: PromptTemplatesRepository,
  ) {}

  async execute(input: GenerateTextInput): Promise<GenerateTextResult> {
    const brand = await this.brands.findById(input.brandId);
    if (brand === null) {
      throw new BrandNotFoundError(input.brandId);
    }

    const template = await this.loadTemplate(input);
    const prompts = buildBrandPrompt(brand, input, template);
    const generated = await this.generator.generate({
      brandId: input.brandId,
      systemPrompt: prompts.systemPrompt,
      userPrompt: prompts.userPrompt,
      mode: input.mode,
    });
    const content = parseGeneratedText(
      input.mode,
      generated.text,
      generated.model,
    );

    return {
      model: generated.model,
      tokensUsed: generated.tokensUsed,
      ideas: content.ideas ?? [],
      variants: content.variants ?? [],
      ...(content.brief === undefined ? {} : { brief: content.brief }),
    };
  }

  private async loadTemplate(
    input: GenerateTextInput,
  ): Promise<PromptTemplate | undefined> {
    if (input.templateId === undefined) {
      return undefined;
    }
    const template = await this.promptTemplates.findByIdForBrand(
      input.templateId,
      input.brandId,
    );
    if (template === null || !template.isActive) {
      throw new PromptTemplateNotFoundError(input.templateId);
    }
    return template;
  }
}
