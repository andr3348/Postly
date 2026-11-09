import { Inject, Injectable } from '@nestjs/common';
import { BrandNotFoundError } from '../../../shared/errors.js';
import {
  BRANDS_REPOSITORY,
  type BrandsRepository,
} from '../../brand/domain/ports/brands.repository.js';
import {
  emptyBrandAiSettings,
  toSafeBrandAiSettings,
  type BrandAiSettings,
} from '../domain/brand-ai-settings.entity.js';
import {
  BRAND_AI_SETTINGS_REPOSITORY,
  type BrandAiSettingsRepository,
} from '../domain/ports/brand-ai-settings.repository.js';

@Injectable()
export class GetBrandAiSettingsUseCase {
  constructor(
    @Inject(BRANDS_REPOSITORY) private readonly brands: BrandsRepository,
    @Inject(BRAND_AI_SETTINGS_REPOSITORY)
    private readonly settings: BrandAiSettingsRepository,
  ) {}

  async execute(brandId: string): Promise<BrandAiSettings> {
    const brand = await this.brands.findById(brandId);
    if (brand === null) {
      throw new BrandNotFoundError(brandId);
    }

    const stored = await this.settings.findByBrandId(brandId);
    return stored === null
      ? emptyBrandAiSettings(brandId)
      : toSafeBrandAiSettings(stored);
  }
}
