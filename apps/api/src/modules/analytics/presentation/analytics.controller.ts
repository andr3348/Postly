import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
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
  getSummary(@Query({ schema: analyticsQuerySchema }) query: AnalyticsQueryDto) {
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
  ) {
    return this.insights.execute(body);
  }
}
