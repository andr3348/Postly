import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../../../shared/decorators.js';
import { ClaimDispatchUseCase } from '../application/claim-dispatch.use-case.js';
import { ClaimMetricsUseCase } from '../application/claim-metrics.use-case.js';
import { RecordTargetMetricsUseCase } from '../application/record-target-metrics.use-case.js';
import { ReportTargetUseCase } from '../application/report-target.use-case.js';
import { N8nApiKeyGuard } from '../infrastructure/n8n-api-key.guard.js';
import {
  metricsTargetsQuerySchema,
  recordTargetMetricsSchema,
  reportTargetSchema,
  type MetricsTargetsQueryDto,
  type RecordTargetMetricsDto,
  type ReportTargetDto,
} from './schemas/dispatch.schema.js';

/**
 * Superficie máquina-a-máquina para n8n (NO dashboard humano), versionada
 * como `/api/v1/dispatch` (URI versioning; el resto del API va sin versión).
 * `@Public()` solo omite el guard JWT de usuarios; la auth real es
 * `N8nApiKeyGuard` (header `x-api-key`). Sin TLS en producción, ni esto basta.
 */
@Public()
@UseGuards(N8nApiKeyGuard)
@Controller({ path: 'dispatch', version: '1' })
export class DispatchController {
  constructor(
    private readonly claim: ClaimDispatchUseCase,
    private readonly report: ReportTargetUseCase,
    private readonly claimMetrics: ClaimMetricsUseCase,
    private readonly recordMetrics: RecordTargetMetricsUseCase,
  ) {}

  /**
   * Reclama la próxima publicación vencida con credenciales incluidas.
   * Antes expira leases vencidos (n8n que reclamó y nunca reportó: reencola o FAILED).
   * Siempre 200 con cuerpo: sin nada vencido devuelve
   * `{ publication: null, targets: [] }` (nunca 204) para que n8n distinga
   * "sin trabajo" con una señal explícita y no con un cuerpo ausente.
   * `@Res()` puro: con passthrough Nest responde el `undefined` de vuelta
   * y desmonta headers ya enviados (ERR_HTTP_HEADERS_SENT intermitente).
   */
  @Post('claim')
  async claimNext(@Res() res: Response): Promise<void> {
    const claim = await this.claim.execute();
    if (claim === null) {
      res.status(HttpStatus.OK).json({ publication: null, targets: [] });
      return;
    }
    res.status(HttpStatus.OK).json(claim);
  }

  @Post('targets/:targetId/report')
  @HttpCode(HttpStatus.OK)
  reportTarget(
    @Param('targetId') targetId: string,
    @Body({ schema: reportTargetSchema }) body: ReportTargetDto,
  ) {
    return this.report.execute({ targetId, ...body });
  }

  /**
   * Destinos FB/IG publicados que toca refrescar. No bloquea ni reserva nada:
   * leer insights es idempotente, así que dos ejecuciones simultáneas no
   * duplican publicaciones (a diferencia del claim de publicación). El
   * repositorio excluye los que ya tienen un snapshot reciente.
   */
  @Get('metrics-targets')
  metricsTargets(@Query({ schema: metricsTargetsQuerySchema }) query: MetricsTargetsQueryDto) {
    return this.claimMetrics.execute({ limit: query.limit });
  }

  /** Registra un snapshot plano para un target ya publicado. */
  @Post('targets/:targetId/metrics')
  @HttpCode(HttpStatus.CREATED)
  recordTargetMetrics(
    @Param('targetId') targetId: string,
    @Body({ schema: recordTargetMetricsSchema }) body: RecordTargetMetricsDto,
  ) {
    return this.recordMetrics.execute({ targetId, snapshot: body });
  }
}
