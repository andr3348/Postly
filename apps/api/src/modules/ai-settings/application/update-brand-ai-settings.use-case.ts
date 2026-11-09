import { Inject, Injectable } from '@nestjs/common';
import { BrandNotFoundError } from '../../../shared/errors.js';
import {
  BRANDS_REPOSITORY,
  type BrandsRepository,
} from '../../brand/domain/ports/brands.repository.js';
import {
  toSafeBrandAiSettings,
  type BrandAiSettings,
} from '../domain/brand-ai-settings.entity.js';
import {
  AI_CONFIG_RESOLVER,
  type AiConfigResolver,
} from '../domain/ports/ai-config.resolver.js';
import {
  BRAND_AI_SETTINGS_REPOSITORY,
  type BrandAiSettingsRepository,
  type UpdateBrandAiSettingsData,
} from '../domain/ports/brand-ai-settings.repository.js';

export interface UpdateBrandAiSettingsInput
  extends UpdateBrandAiSettingsData {
  readonly brandId: string;
}

@Injectable()
export class UpdateBrandAiSettingsUseCase {
  constructor(
    @Inject(BRANDS_REPOSITORY) private readonly brands: BrandsRepository,
    @Inject(BRAND_AI_SETTINGS_REPOSITORY)
    private readonly settings: BrandAiSettingsRepository,
    @Inject(AI_CONFIG_RESOLVER)
    private readonly resolver: AiConfigResolver,
  ) {}

  async execute(
    input: UpdateBrandAiSettingsInput,
  ): Promise<BrandAiSettings> {
    const { brandId, ...data } = input;
    const brand = await this.brands.findById(brandId);
    if (brand === null) {
      throw new BrandNotFoundError(brandId);
    }

    const stored = await this.settings.upsert(brandId, data);
    this.resolver.invalidate(brandId);
    return toSafeBrandAiSettings(stored);
  }
}
