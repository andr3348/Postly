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
import {
  PUBLICATIONS_REPOSITORY,
  type PublicationsRepository,
} from '../../publications/domain/ports/publications.repository.js';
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
    @Inject(PUBLICATIONS_REPOSITORY)
    private readonly publications: PublicationsRepository,
  ) {}

  async execute(input: GenerateTextInput): Promise<GenerateTextResult> {
    const brand = await this.brands.findById(input.brandId);
    if (brand === null) {
      throw new BrandNotFoundError(input.brandId);
    }

    const template = await this.loadTemplate(input);
    // Only IDEAS recommends a media source: count real assets (manual
    // uploads) to guide `AI` vs `REAL`.
    const realAssetsCount =
      input.mode === 'IDEAS'
        ? await this.publications.countManualMedia(input.brandId)
        : undefined;
    const prompts = buildBrandPrompt(
      brand,
      { ...input, realAssetsCount },
      template,
    );
    const generated = await this.generator.generate({
      brandId: input.brandId,
      systemPrompt: prompts.systemPrompt,
      userPrompt: prompts.userPrompt,
      mode: input.mode,
      validate: (result) =>
        parseGeneratedText(
          input.mode,
          result.text,
          result.model,
          result.provider,
        ),
    });
    const content = parseGeneratedText(
      input.mode,
      generated.text,
      generated.model,
      generated.provider,
    );

    return {
      model: generated.model,
      ...(generated.provider === undefined
        ? {}
        : { provider: generated.provider }),
      tokensUsed: generated.tokensUsed,
      ideas: content.ideas ?? [],
      variants: content.variants ?? [],
      ...(content.brief === undefined ? {} : { brief: content.brief }),
      ...(content.reply === undefined ? {} : { reply: content.reply }),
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
