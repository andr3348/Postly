import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service.js';
import type { PublicationMediaPage } from '../domain/publication-media.entity.js';
import type { Publication } from '../domain/publication.entity.js';
import type {
  CreatePublicationData,
  PublicationFilters,
  PublicationMediaQuery,
  PublicationsRepository,
  UpdatePublicationData,
} from '../domain/ports/publications.repository.js';
import { writeAuditEvent } from './prisma-publication-audit.writer.js';
import { toDomainMediaItem, toDomainPublication } from './prisma-publication-mappers.js';

/**
 * Adaptador Prisma de `PublicationsRepository`.
 * Único lugar del módulo que conoce al cliente generado.
 */
@Injectable()
export class PrismaPublicationsRepository implements PublicationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<Publication | null> {
    const row = await this.prisma.client.publication.findUnique({ where: { id } });
    return row === null ? null : toDomainPublication(row);
  }

  async findMany(filters: PublicationFilters): Promise<Publication[]> {
    const rows = await this.prisma.client.publication.findMany({
      where: {
        brandId: filters.brandId,
        userId: filters.userId,
        status: filters.status,
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toDomainPublication);
  }

  async findMediaLibrary(query: PublicationMediaQuery): Promise<PublicationMediaPage> {
    const rows = await this.prisma.client.publication.findMany({
      where: {
        brandId: query.brandId,
        mediaType: query.mediaType,
        modelMedia: { not: null },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (query.page - 1) * query.limit,
      // Una fila extra evita un COUNT(*) solo para saber si hay otra página.
      take: query.limit + 1,
      select: {
        id: true,
        title: true,
        mediaUrl: true,
        mediaType: true,
        modelMedia: true,
        status: true,
        createdAt: true,
      },
    });

    const hasMore = rows.length > query.limit;
    const visibleRows = hasMore ? rows.slice(0, query.limit) : rows;

    return {
      items: visibleRows.map(toDomainMediaItem),
      page: query.page,
      hasMore,
    };
  }

  async countManualMedia(brandId: string): Promise<number> {
    return this.prisma.client.publication.count({
      where: { brandId, modelMedia: null },
    });
  }

  async create(data: CreatePublicationData): Promise<Publication> {
    return this.prisma.client.$transaction(async (tx) => {
      const row = await tx.publication.create({
        data: {
          brandId: data.brandId,
          userId: data.userId,
          originalPrompt: data.originalPrompt,
          title: data.title,
          copy: data.copy,
          mediaUrl: data.mediaUrl,
          mediaType: data.mediaType ?? 'IMAGE',
          modelText: data.modelText,
          modelMedia: data.modelMedia,
          tokensUsed: data.tokensUsed,
          promptTemplateId: data.promptTemplateId,
        },
      });
      await writeAuditEvent(tx, {
        publicationId: row.id,
        fromStatus: null,
        toStatus: row.status,
        audit: {
          actorUserId: data.userId,
          action: 'CREATED',
          reason: 'Borrador creado',
        },
      });
      return toDomainPublication(row);
    });
  }

  async update(id: string, data: UpdatePublicationData): Promise<Publication> {
    const updateData = {
      originalPrompt: data.originalPrompt,
      title: data.title,
      copy: data.copy,
      mediaUrl: data.mediaUrl,
      mediaType: data.mediaType,
      modelMedia: data.modelMedia,
      status: data.status,
      scheduledAt: data.scheduledAt,
      approvedById: data.approvedById,
      approvedAt: data.approvedAt,
      dispatchedAt: data.dispatchedAt,
      dispatchAttemptId: data.dispatchAttemptId,
    };

    if (data.audit === undefined) {
      const row = await this.prisma.client.publication.update({
        where: { id },
        data: updateData,
      });
      return toDomainPublication(row);
    }

    const audit = data.audit;
    const row = await this.prisma.client.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Publication" WHERE "id" = ${id} FOR UPDATE`;
      const before = await tx.publication.findUnique({
        where: { id },
        select: { status: true },
      });
      const updated = await tx.publication.update({
        where: { id },
        data: updateData,
      });
      if (before !== null && before.status !== updated.status) {
        await writeAuditEvent(tx, {
          publicationId: id,
          fromStatus: before.status,
          toStatus: updated.status,
          audit,
        });
      }
      return updated;
    });
    return toDomainPublication(row);
  }

  async findDueDispatch(limit: number, now: Date): Promise<Publication[]> {
    const rows = await this.prisma.client.publication.findMany({
      where: { status: 'SCHEDULED', scheduledAt: { lte: now } },
      orderBy: { scheduledAt: 'asc' },
      take: limit,
    });
    return rows.map(toDomainPublication);
  }

  async markProcessing(id: string, dispatchAttemptId: string, now: Date): Promise<boolean> {
    return this.prisma.client.$transaction(async (tx) => {
      const claimed = await tx.publication.updateMany({
        where: { id, status: 'SCHEDULED' },
        data: {
          status: 'PROCESSING',
          dispatchedAt: now,
          dispatchAttemptId,
        },
      });
      if (claimed.count === 0) {
        return false;
      }
      await writeAuditEvent(tx, {
        publicationId: id,
        fromStatus: 'SCHEDULED',
        toStatus: 'PROCESSING',
        audit: {
          actorUserId: null,
          action: 'DISPATCHED',
          reason: 'Despacho reclamado por n8n',
        },
      });
      return true;
    });
  }

  async findStaleProcessing(olderThan: Date, limit: number): Promise<Publication[]> {
    const rows = await this.prisma.client.publication.findMany({
      where: { status: 'PROCESSING', dispatchedAt: { lt: olderThan } },
      orderBy: { dispatchedAt: 'asc' },
      take: limit,
    });
    return rows.map(toDomainPublication);
  }
}
