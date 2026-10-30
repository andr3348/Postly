import type { MetricSnapshot, TargetMetric } from '../metric.entity.js';
import type { PublicationTarget } from '../target.entity.js';

/** Destino publicado que ya toca refrescar (o que nunca tuvo snapshot). */
export interface MetricsDueTarget {
  readonly target: PublicationTarget;
  readonly brandId: string;
  readonly lastCapturedAt: Date | null;
}

export interface FindDueMetricsInput {
  /** Solo targets cuyo último snapshot sea anterior a este corte. */
  readonly capturedBefore: Date;
  /** Ventana de publicación: no se consultan posts viejos indefinidamente. */
  readonly publishedAfter: Date;
  readonly limit: number;
}

/** Puerto de persistencia de snapshots de métricas (hoy: Prisma). */
export interface PublicationMetricsRepository {
  record(targetId: string, snapshot: MetricSnapshot): Promise<TargetMetric>;
  history(targetId: string): Promise<TargetMetric[]>;
  /** Targets SUCCESS de FB/IG con externalPostId y sin snapshot reciente. */
  findDueTargets(input: FindDueMetricsInput): Promise<MetricsDueTarget[]>;
}

export const PUBLICATION_METRICS_REPOSITORY: unique symbol = Symbol(
  'PublicationMetricsRepository',
);
