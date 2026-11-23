import type { PublicationStatus } from './publication.entity.js';

/**
 * Acción registrada en la bitácora de publicaciones.
 * No se actualiza ni se elimina: cada transición genera una fila nueva.
 */
export type PublicationAuditAction =
  | 'CREATED'
  | 'SUBMITTED'
  | 'APPROVED'
  | 'REJECTED'
  | 'RETRIED'
  | 'DISPATCHED'
  | 'REPORTED'
  | 'EXPIRED';

/**
 * Evento inmutable de la bitácora. `actorUserId`/`actorName` quedan en
 * `null` cuando la acción la ejecuta un proceso automático (n8n o el
 * barrido de leases vencidos).
 */
export interface PublicationAuditEvent {
  readonly id: string;
  readonly publicationId: string;
  readonly publicationTitle: string | null;
  readonly brandName: string | null;
  readonly actorUserId: string | null;
  readonly actorName: string | null;
  readonly action: PublicationAuditAction;
  readonly fromStatus: PublicationStatus | null;
  readonly toStatus: PublicationStatus | null;
  readonly reason: string | null;
  readonly createdAt: Date;
}

/** Contexto que acompaña a una escritura de estado para dejar el evento. */
export interface PublicationAuditContext {
  readonly actorUserId: string | null;
  readonly action: PublicationAuditAction;
  readonly reason?: string | null;
}
