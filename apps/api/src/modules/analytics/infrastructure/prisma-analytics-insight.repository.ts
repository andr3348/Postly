import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service.js';
import type { StoredAnalyticsInsight } from '../domain/analytics-insight.entity.js';
import type {
  AnalyticsInsightRepository,
  SaveAnalyticsInsightInput,
} from '../domain/ports/analytics-insight.repository.js';

/** Adaptador Prisma del cache de Insights IA (un registro por marca). */
@Injectable()
export class PrismaAnalyticsInsightRepository implements AnalyticsInsightRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByBrand(brandId: string): Promise<StoredAnalyticsInsight | null> {
    const row = await this.prisma.client.analyticsInsight.findUnique({
      where: { brandId },
    });
    return row === null ? null : toDomain(row);
  }

  async save(input: SaveAnalyticsInsightInput): Promise<StoredAnalyticsInsight> {
    const data = {
      headline: input.content.headline,
      summary: input.content.summary,
      recommendations: [...input.content.recommendations],
      dataHash: input.dataHash,
      model: input.model,
      tokensUsed: input.tokensUsed,
      generatedAt: input.generatedAt,
    };
    const row = await this.prisma.client.analyticsInsight.upsert({
      where: { brandId: input.brandId },
      create: { brandId: input.brandId, ...data },
      update: data,
    });
    return toDomain(row);
  }
}

interface InsightRow {
  readonly brandId: string;
  readonly headline: string;
  readonly summary: string;
  readonly recommendations: readonly string[];
  readonly dataHash: string;
  readonly model: string;
  readonly tokensUsed: number | null;
  readonly generatedAt: Date;
}

function toDomain(row: InsightRow): StoredAnalyticsInsight {
  return {
    brandId: row.brandId,
    headline: row.headline,
    summary: row.summary,
    recommendations: [...row.recommendations],
    dataHash: row.dataHash,
    model: row.model,
    tokensUsed: row.tokensUsed,
    generatedAt: row.generatedAt,
  };
}
