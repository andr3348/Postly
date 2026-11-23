import type {
  PublicationAuditAction,
  PublicationAuditEvent,
} from '../publication-audit.entity.js';
import type { PublicationStatus } from '../publication.entity.js';

export interface RecentAuditFilters {
  /** `null` = ADMIN bootstrap global; el resto queda acotado a su marca. */
  readonly brandId: string | null;
  readonly limit: number;
}

/** Filtros de la consulta por publicación (RF-03: estado o actor). */
export interface PublicationAuditFilters {
  readonly action?: PublicationAuditAction;
  readonly actorUserId?: string;
  readonly status?: PublicationStatus;
}

/**
 * Consulta de la bitácora. La escritura ocurre dentro de las transacciones
 * de publicación (repositorio / unit of work), no en este puerto.
 */
export interface PublicationAuditRepository {
  listByPublication(
    publicationId: string,
    filters?: PublicationAuditFilters,
  ): Promise<PublicationAuditEvent[]>;
  listRecent(filters: RecentAuditFilters): Promise<PublicationAuditEvent[]>;
}

export const PUBLICATION_AUDIT_REPOSITORY: unique symbol = Symbol(
  'PublicationAuditRepository',
);
