import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service.js';
import type { MetricSnapshot, TargetMetric } from '../domain/metric.entity.js';
import type {
  FindDueMetricsInput,
  MetricsDueTarget,
  PublicationMetricsRepository,
} from '../domain/ports/publication-metrics.repository.js';
import { toDomainTarget } from './prisma-publication-mappers.js';

/** Adaptador Prisma de `PublicationMetricsRepository`. */
@Injectable()
export class PrismaPublicationMetricsRepository implements PublicationMetricsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async record(targetId: string, snapshot: MetricSnapshot): Promise<TargetMetric> {
    const row = await this.prisma.client.targetMetric.create({
      data: {
        publicationTargetId: targetId,
        impressions: snapshot.impressions ?? 0,
        likes: snapshot.likes ?? 0,
        comments: snapshot.comments ?? 0,
        shares: snapshot.shares ?? 0,
        clicks: snapshot.clicks ?? 0,
      },
    });
    return toDomainMetric(row);
  }

  async history(targetId: string): Promise<TargetMetric[]> {
    const rows = await this.prisma.client.targetMetric.findMany({
      where: { publicationTargetId: targetId },
      orderBy: { capturedAt: 'asc' },
    });
    return rows.map(toDomainMetric);
  }

  async findDueTargets(input: FindDueMetricsInput): Promise<MetricsDueTarget[]> {
    const rows = await this.prisma.client.publicationTarget.findMany({
      where: {
        status: 'SUCCESS',
        platform: { in: ['FACEBOOK', 'INSTAGRAM'] },
        externalPostId: { not: null },
        publishedAt: { not: null, gte: input.publishedAfter },
        // `none` de snapshots recientes = nunca medido o último snapshot viejo.
        metrics: { none: { capturedAt: { gte: input.capturedBefore } } },
      },
      include: {
        publication: { select: { brandId: true } },
        metrics: {
          orderBy: { capturedAt: 'desc' },
          take: 1,
          select: { capturedAt: true },
        },
      },
      orderBy: [{ publishedAt: 'asc' }, { id: 'asc' }],
      take: input.limit,
    });

    return rows.map((row) => ({
      target: toDomainTarget(row),
      brandId: row.publication.brandId,
      lastCapturedAt: row.metrics[0]?.capturedAt ?? null,
    }));
  }
}

interface MetricRow {
  readonly id: string;
  readonly publicationTargetId: string;
  readonly impressions: number;
  readonly likes: number;
  readonly comments: number;
  readonly shares: number;
  readonly clicks: number;
  readonly capturedAt: Date;
}

function toDomainMetric(row: MetricRow): TargetMetric {
  return {
    id: row.id,
    publicationTargetId: row.publicationTargetId,
    impressions: row.impressions,
    likes: row.likes,
    comments: row.comments,
    shares: row.shares,
    clicks: row.clicks,
    capturedAt: row.capturedAt,
  };
}
