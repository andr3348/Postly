import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/prisma/prisma.module.js';
import { BrandModule } from '../brand/brand.module.js';
import { GenerationModule } from '../generation/generation.module.js';
import { PublicationsModule } from '../publications/publications.module.js';
import { GetAnalyticsInsightUseCase } from './application/get-analytics-insight.use-case.js';
import { GetAnalyticsSummaryUseCase } from './application/get-analytics-summary.use-case.js';
import { ANALYTICS_INSIGHT_REPOSITORY } from './domain/ports/analytics-insight.repository.js';
import { PrismaAnalyticsInsightRepository } from './infrastructure/prisma-analytics-insight.repository.js';
import { AnalyticsController } from './presentation/analytics.controller.js';

/**
 * Módulo analytics: agregados de solo lectura + Insights IA cacheados.
 * Reutiliza los puertos de Publications, el contexto de Brand y el adaptador
 * Gemini exportado por Generation.
 */
@Module({
  imports: [PrismaModule, BrandModule, PublicationsModule, GenerationModule],
  controllers: [AnalyticsController],
  providers: [
    GetAnalyticsSummaryUseCase,
    GetAnalyticsInsightUseCase,
    {
      provide: ANALYTICS_INSIGHT_REPOSITORY,
      useClass: PrismaAnalyticsInsightRepository,
    },
  ],
})
export class AnalyticsModule {}
