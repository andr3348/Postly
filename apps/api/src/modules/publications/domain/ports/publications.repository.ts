import type { PublicationMediaPage } from '../publication-media.entity.js';
import type { PublicationAuditContext } from '../publication-audit.entity.js';
import type {
  Publication,
  PublicationMediaType,
  PublicationStatus,
} from '../publication.entity.js';

export interface PublicationFilters {
  readonly brandId?: string;
  readonly userId?: string;
  readonly status?: PublicationStatus;
}

/** Consulta de la biblioteca: siempre acotada a una marca. */
export interface PublicationMediaQuery {
  readonly brandId: string;
  readonly mediaType?: PublicationMediaType;
  readonly page: number;
  readonly limit: number;
}

export interface CreatePublicationData {
  readonly brandId: string;
  readonly userId: string;
  readonly originalPrompt: string;
  readonly title?: string | null;
  readonly copy: string;
  readonly mediaUrl: string;
  readonly mediaType?: PublicationMediaType;
  readonly modelText?: string;
  readonly modelMedia?: string;
  readonly tokensUsed?: number | null;
  readonly promptTemplateId?: string;
}

export interface UpdatePublicationData {
  readonly originalPrompt?: string;
  readonly title?: string | null;
  readonly copy?: string;
  readonly mediaUrl?: string;
  readonly mediaType?: PublicationMediaType;
  readonly modelMedia?: string | null;
  readonly status?: PublicationStatus;
  readonly scheduledAt?: Date | null;
  readonly approvedById?: string | null;
  readonly approvedAt?: Date | null;
  readonly dispatchedAt?: Date | null;
  readonly dispatchAttemptId?: string | null;
  /**
   * Si el `status` cambia, la implementación de persistencia escribe el
   * evento de bitácora en la misma transacción.
   */
  readonly audit?: PublicationAuditContext;
}

/**
 * Puerto de persistencia de publicaciones.
 * El adaptador vive en `infrastructure/` (hoy: Prisma).
 */
export interface PublicationsRepository {
  findById(id: string): Promise<Publication | null>;
  findMany(filters: PublicationFilters): Promise<Publication[]>;
  /** Galería de medios fal: filas con `modelMedia`, más recientes primero. */
  findMediaLibrary(query: PublicationMediaQuery): Promise<PublicationMediaPage>;
  /**
   * Assets reales de la marca: publicaciones con media manual
   * (`modelMedia` nulo). Guía la recomendación `AI` vs `REAL` de las ideas.
   */
  countManualMedia(brandId: string): Promise<number>;
  create(data: CreatePublicationData): Promise<Publication>;
  update(id: string, data: UpdatePublicationData): Promise<Publication>;
  /** Próximas vencidas para despacho (SCHEDULED + scheduledAt pasado). */
  findDueDispatch(limit: number, now: Date): Promise<Publication[]>;
  /**
   * Reclamo atómico: pasa a PROCESSING solo si sigue SCHEDULED y fija el
   * intento vigente. `false` = otro worker la tomó (reintentar con la siguiente).
   */
  markProcessing(id: string, dispatchAttemptId: string, now: Date): Promise<boolean>;
  /**
   * Leases vencidos: PROCESSING cuyo `dispatchedAt` quedó detrás del corte
   * (n8n reclamó y no reportó). El barrido los cierra sin reintento.
   */
  findStaleProcessing(olderThan: Date, limit: number): Promise<Publication[]>;
}

export const PUBLICATIONS_REPOSITORY: unique symbol = Symbol('PublicationsRepository');
