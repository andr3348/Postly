import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/prisma/prisma.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { BrandModule } from '../brand/brand.module.js';
import { GetBrandAiSettingsUseCase } from './application/get-brand-ai-settings.use-case.js';
import { UpdateBrandAiSettingsUseCase } from './application/update-brand-ai-settings.use-case.js';
import { VerifyAiProviderUseCase } from './application/verify-ai-provider.use-case.js';
import { AI_CONFIG_RESOLVER } from './domain/ports/ai-config.resolver.js';
import {
  FAL_VERIFIER,
  GEMINI_VERIFIER,
  R2_VERIFIER,
} from './domain/ports/ai-provider-verifier.js';
import { BRAND_AI_SETTINGS_REPOSITORY } from './domain/ports/brand-ai-settings.repository.js';
import { HttpFalVerifier } from './infrastructure/http-fal-verifier.js';
import { HttpGeminiVerifier } from './infrastructure/http-gemini-verifier.js';
import { PrismaAiConfigResolver } from './infrastructure/prisma-ai-config.resolver.js';
import { PrismaBrandAiSettingsRepository } from './infrastructure/prisma-brand-ai-settings.repository.js';
import { R2VerifierAdapter } from './infrastructure/r2-verifier.js';
import { BrandAiSettingsController } from './presentation/brand-ai-settings.controller.js';

/**
 * Configuración de proveedores de IA por marca (Gemini, fal.ai y R2).
 * La resolución `DB → entorno → default` se exporta para que Generation y
 * Uploads usen las credenciales de la marca activa.
 */
@Module({
  imports: [PrismaModule, BrandModule, AuthModule],
  controllers: [BrandAiSettingsController],
  providers: [
    GetBrandAiSettingsUseCase,
    UpdateBrandAiSettingsUseCase,
    VerifyAiProviderUseCase,
    {
      provide: BRAND_AI_SETTINGS_REPOSITORY,
      useClass: PrismaBrandAiSettingsRepository,
    },
    { provide: AI_CONFIG_RESOLVER, useClass: PrismaAiConfigResolver },
    {
      provide: GEMINI_VERIFIER,
      useFactory: () => new HttpGeminiVerifier(),
    },
    {
      provide: FAL_VERIFIER,
      useFactory: () => new HttpFalVerifier(),
    },
    {
      provide: R2_VERIFIER,
      useFactory: () => new R2VerifierAdapter(),
    },
  ],
  exports: [AI_CONFIG_RESOLVER],
})
export class AiSettingsModule {}
