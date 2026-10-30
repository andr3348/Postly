import { Inject, Injectable } from '@nestjs/common';
import {
  PublicationTargetNotFoundError,
  TargetNotPublishedError,
} from '../../../shared/errors.js';
import type { MetricSnapshot, TargetMetric } from '../../publications/domain/metric.entity.js';
import {
  PUBLICATION_METRICS_REPOSITORY,
  type PublicationMetricsRepository,
} from '../../publications/domain/ports/publication-metrics.repository.js';
import {
  PUBLICATION_TARGETS_REPOSITORY,
  type PublicationTargetsRepository,
} from '../../publications/domain/ports/publication-targets.repository.js';

export interface RecordTargetMetricsInput {
  readonly targetId: string;
  readonly snapshot: MetricSnapshot;
}

/**
 * Persiste un snapshot recolectado por n8n. A diferencia del endpoint del
 * dashboard, no comprueba autorización de usuario: la ruta vive detrás de
 * `N8nApiKeyGuard`. Solo se miden destinos publicados.
 */
@Injectable()
export class RecordTargetMetricsUseCase {
  constructor(
    @Inject(PUBLICATION_TARGETS_REPOSITORY)
    private readonly targets: PublicationTargetsRepository,
    @Inject(PUBLICATION_METRICS_REPOSITORY)
    private readonly metrics: PublicationMetricsRepository,
  ) {}

  async execute(input: RecordTargetMetricsInput): Promise<TargetMetric> {
    const target = await this.targets.findById(input.targetId);
    if (target === null) {
      // El endpoint recibe un targetId suelto, sin publicación en la URL.
      throw new PublicationTargetNotFoundError(input.targetId, input.targetId);
    }
    if (target.status !== 'SUCCESS') {
      throw new TargetNotPublishedError(target.publicationId, target.platform);
    }
    return this.metrics.record(target.id, input.snapshot);
  }
}
