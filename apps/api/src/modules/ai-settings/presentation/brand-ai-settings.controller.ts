import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../../auth/infrastructure/admin.guard.js';
import { BrandAccessGuard } from '../../../shared/brand-access.guard.js';
import type { BrandAiSettings } from '../domain/brand-ai-settings.entity.js';
import { GetBrandAiSettingsUseCase } from '../application/get-brand-ai-settings.use-case.js';
import { UpdateBrandAiSettingsUseCase } from '../application/update-brand-ai-settings.use-case.js';
import {
  VerifyAiProviderUseCase,
  type VerifyAiProviderResult,
} from '../application/verify-ai-provider.use-case.js';
import {
  updateBrandAiSettingsSchema,
  type UpdateBrandAiSettingsDto,
} from './schemas/update-ai-settings.schema.js';
import {
  verifyAiProviderSchema,
  type VerifyAiProviderDto,
} from './schemas/verify-ai-provider.schema.js';

/**
 * Configuración de IA por marca. Las respuestas nunca incluyen secretos: solo
 * valores no sensibles y flags de "está configurado". Las mutaciones y las
 * pruebas de credenciales exigen ADMIN; la lectura está disponible para
 * cualquier sesión con acceso a la marca.
 */
@Controller('brands/:brandId/ai-settings')
@UseGuards(BrandAccessGuard)
export class BrandAiSettingsController {
  constructor(
    private readonly getSettings: GetBrandAiSettingsUseCase,
    private readonly updateSettings: UpdateBrandAiSettingsUseCase,
    private readonly verifyProvider: VerifyAiProviderUseCase,
  ) {}

  @Get()
  async findOne(
    @Param('brandId') brandId: string,
  ): Promise<{ settings: BrandAiSettings }> {
    const settings = await this.getSettings.execute(brandId);
    return { settings };
  }

  @Put()
  @UseGuards(AdminGuard)
  async update(
    @Param('brandId') brandId: string,
    @Body({ schema: updateBrandAiSettingsSchema })
    dto: UpdateBrandAiSettingsDto,
  ): Promise<{ settings: BrandAiSettings }> {
    const settings = await this.updateSettings.execute({ brandId, ...dto });
    return { settings };
  }

  @Post('verify')
  @UseGuards(AdminGuard)
  @HttpCode(HttpStatus.OK)
  async verify(
    @Param('brandId') brandId: string,
    @Body({ schema: verifyAiProviderSchema }) dto: VerifyAiProviderDto,
  ): Promise<VerifyAiProviderResult> {
    return this.verifyProvider.execute({ brandId, ...dto });
  }
}
