import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service.js';
import type { PublicationAuditEvent } from '../domain/publication-audit.entity.js';
import type {
  PublicationAuditFilters,
  PublicationAuditRepository,
  RecentAuditFilters,
} from '../domain/ports/publication-audit.repository.js';
import { toDomainAuditEvent } from './prisma-publication-audit.mappers.js';

const actorSelect = { select: { name: true } } as const;

/**
 * Adaptador de lectura de la bitácora. La escritura vive en las
 * transacciones de publicación para que estado y evento sean atómicos.
 */
@Injectable()
export class PrismaPublicationAuditRepository implements PublicationAuditRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listByPublication(
    publicationId: string,
    filters: PublicationAuditFilters = {},
  ): Promise<PublicationAuditEvent[]> {
    const rows = await this.prisma.client.publicationAuditEvent.findMany({
      where: {
        publicationId,
        action: filters.action,
        actorUserId: filters.actorUserId,
        ...(filters.status === undefined
          ? {}
          : {
              OR: [
                { fromStatus: filters.status },
                { toStatus: filters.status },
              ],
            }),
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      include: {
        actorUser: actorSelect,
        publication: {
          select: {
            title: true,
            brand: { select: { name: true } },
          },
        },
      },
    });
    return rows.map(toDomainAuditEvent);
  }

  async listRecent(filters: RecentAuditFilters): Promise<PublicationAuditEvent[]> {
    const rows = await this.prisma.client.publicationAuditEvent.findMany({
      where:
        filters.brandId === null
          ? undefined
          : { publication: { brandId: filters.brandId } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: filters.limit,
      include: {
        actorUser: actorSelect,
        publication: {
          select: {
            title: true,
            brand: { select: { name: true } },
          },
        },
      },
    });
    return rows.map(toDomainAuditEvent);
  }
}
