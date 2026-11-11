import { Inject, Injectable } from '@nestjs/common';
import { BRANDS_REPOSITORY, type BrandsRepository } from '../../brand/domain/ports/brands.repository.js';
import { BrandNotFoundError } from '../../../shared/errors.js';
import {
  PROMPT_TEMPLATES_REPOSITORY,
  type PromptTemplatesRepository,
} from '../../prompt-templates/domain/ports/prompt-templates.repository.js';
import type { Publication, PublicationMediaType } from '../domain/publication.entity.js';
import {
  PUBLICATIONS_REPOSITORY,
  type PublicationsRepository,
} from '../domain/ports/publications.repository.js';

export interface CreatePublicationInput {
  readonly brandId: string;
  readonly userId: string;
  readonly originalPrompt?: string;
  readonly title?: string | null;
  readonly copy: string;
  readonly mediaUrl: string;
  readonly mediaType?: PublicationMediaType;
  readonly modelText?: string;
  readonly modelMedia?: string;
  readonly tokensUsed?: number | null;
  readonly promptTemplateId?: string;
}

/** Crea la publicación en DRAFT (ya generada por IA y editable). */
@Injectable()
export class CreatePublicationUseCase {
  constructor(
    @Inject(PUBLICATIONS_REPOSITORY) private readonly publications: PublicationsRepository,
    @Inject(BRANDS_REPOSITORY) private readonly brands: BrandsRepository,
    @Inject(PROMPT_TEMPLATES_REPOSITORY)
    private readonly promptTemplates: PromptTemplatesRepository,
  ) {}

  async execute(input: CreatePublicationInput): Promise<Publication> {
    const brand = await this.brands.findById(input.brandId);
    if (brand === null) {
      throw new BrandNotFoundError(input.brandId);
    }
    return this.publications.create({
      brandId: input.brandId,
      userId: input.userId,
      originalPrompt: input.originalPrompt ?? '',
      title: input.title,
      copy: input.copy,
      mediaUrl: input.mediaUrl,
      mediaType: input.mediaType,
      modelText: input.modelText,
      modelMedia: input.modelMedia,
      tokensUsed: input.tokensUsed,
      promptTemplateId: await this.resolvePromptTemplateId(input),
    });
  }

  /**
   * La plantilla es auditoría opcional: si fue borrada o pertenece a otra
   * marca, se omite en vez de romper el alta del borrador ya generado.
   */
  private async resolvePromptTemplateId(
    input: CreatePublicationInput,
  ): Promise<string | undefined> {
    if (input.promptTemplateId === undefined) return undefined;
    const template = await this.promptTemplates.findByIdForBrand(
      input.promptTemplateId,
      input.brandId,
    );
    return template === null ? undefined : input.promptTemplateId;
  }
}
