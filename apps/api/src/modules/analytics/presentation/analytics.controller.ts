import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../../shared/decorators.js';
import { assertBrandAccess } from '../../../shared/brand-access.js';
import { ForbiddenError } from '../../../shared/errors.js';
import { GetAnalyticsInsightUseCase } from '../application/get-analytics-insight.use-case.js';
import { GetAnalyticsSummaryUseCase } from '../application/get-analytics-summary.use-case.js';
import {
  analyticsInsightRequestSchema,
  analyticsQuerySchema,
  type AnalyticsInsightRequestDto,
  type AnalyticsQueryDto,
} from './schemas/analytics.schema.js';

/** Solo lectura + Insights IA para la pestaña Analytics (guard JWT global). */
@Controller('analytics')
export class AnalyticsController {
  constructor(
    private readonly summary: GetAnalyticsSummaryUseCase,
    private readonly insights: GetAnalyticsInsightUseCase,
  ) {}

  @Get('summary')
  getSummary(
    @Query({ schema: analyticsQuerySchema }) query: AnalyticsQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (user.brandId !== null) {
      if (query.brandId !== undefined && query.brandId !== user.brandId) {
        throw new ForbiddenError('No tienes acceso a esta marca.');
      }
      return this.summary.execute({ ...query, brandId: user.brandId });
    }
    return this.summary.execute(query);
  }

  /**
   * Devuelve el insight cacheado si los datos no cambiaron. La primera vez
   * (o si el cache venció) llama a Gemini; `refresh` fuerza el análisis.
   */
  @Post('insights')
  @HttpCode(HttpStatus.OK)
  getInsights(
    @Body({ schema: analyticsInsightRequestSchema }) body: AnalyticsInsightRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    assertBrandAccess(user, body.brandId);
    return this.insights.execute(body);
  }
}
