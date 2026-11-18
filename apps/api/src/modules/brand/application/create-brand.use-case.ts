import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Brand } from '../domain/brand.entity.js';
import {
  BRANDS_REPOSITORY,
  type BrandsRepository,
} from '../domain/ports/brands.repository.js';
import { SeedDefaultPromptTemplatesUseCase } from '../../prompt-templates/application/seed-default-prompt-templates.use-case.js';

export interface CreateBrandInput {
  readonly name: string;
  readonly logoUrl?: string | null;
  readonly websiteUrl?: string | null;
  readonly aiTone?: string;
  readonly aiBrandVoice?: string | null;
  readonly aiTargetAudience?: string | null;
  readonly defaultHashtags?: string[];
  readonly brandColors?: string[];
  readonly visualStyle?: string | null;
}

@Injectable()
export class CreateBrandUseCase {
  private readonly logger = new Logger(CreateBrandUseCase.name);

  constructor(
    @Inject(BRANDS_REPOSITORY) private readonly brands: BrandsRepository,
    private readonly seedDefaultPrompts: SeedDefaultPromptTemplatesUseCase,
  ) {}

  async execute(input: CreateBrandInput): Promise<Brand> {
    const brand = await this.brands.create({
      name: input.name,
      logoUrl: input.logoUrl,
      websiteUrl: input.websiteUrl,
      aiTone: input.aiTone,
      aiBrandVoice: input.aiBrandVoice,
      aiTargetAudience: input.aiTargetAudience,
      defaultHashtags: input.defaultHashtags,
      brandColors: input.brandColors,
      visualStyle: input.visualStyle,
    });

    // Las plantillas base son una comodidad: si fallara el seed, la marca ya
    // quedó creada y se pueden volver a sembrar desde su página de plantillas.
    await this.seedDefaultPrompts.execute(brand.id).catch((error: unknown) => {
      this.logger.warn(
        `No se pudieron sembrar las plantillas de la marca ${brand.id}: ${
          error instanceof Error ? error.message : 'error desconocido'
        }`,
      );
    });

    return brand;
  }
}
