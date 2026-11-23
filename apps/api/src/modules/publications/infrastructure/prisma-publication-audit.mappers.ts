import type {
  PublicationAuditAction,
  PublicationAuditEvent,
} from '../domain/publication-audit.entity.js';
import type { PublicationStatus } from '../domain/publication.entity.js';
import { toDomainStatus } from './prisma-publication-mappers.js';

export interface PublicationAuditEventRow {
  readonly id: string;
  readonly publicationId: string;
  readonly actorUserId: string | null;
  readonly action: string;
  readonly fromStatus: string | null;
  readonly toStatus: string | null;
  readonly reason: string | null;
  readonly createdAt: Date;
  readonly actorUser: { readonly name: string } | null;
  readonly publication?: {
    readonly title: string | null;
    readonly brand?: { readonly name: string } | null;
  } | null;
}

function toDomainAction(value: string): PublicationAuditAction {
  switch (value) {
    case 'CREATED':
    case 'SUBMITTED':
    case 'APPROVED':
    case 'REJECTED':
    case 'RETRIED':
    case 'DISPATCHED':
    case 'REPORTED':
    case 'EXPIRED':
      return value;
    default:
      throw new Error(`[publications] Unknown audit action in database: ${value}`);
  }
}

function toNullableStatus(value: string | null): PublicationStatus | null {
  return value === null ? null : toDomainStatus(value);
}

export function toDomainAuditEvent(
  row: PublicationAuditEventRow,
): PublicationAuditEvent {
  return {
    id: row.id,
    publicationId: row.publicationId,
    publicationTitle: row.publication?.title ?? null,
    brandName: row.publication?.brand?.name ?? null,
    actorUserId: row.actorUserId,
    actorName: row.actorUser?.name ?? null,
    action: toDomainAction(row.action),
    fromStatus: toNullableStatus(row.fromStatus),
    toStatus: toNullableStatus(row.toStatus),
    reason: row.reason,
    createdAt: row.createdAt,
  };
}
