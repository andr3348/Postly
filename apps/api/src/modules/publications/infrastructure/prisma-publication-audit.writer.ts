import type { Prisma } from '@postly/database';
import type { PublicationAuditContext } from '../domain/publication-audit.entity.js';
import type { PublicationStatus } from '../domain/publication.entity.js';

export interface AuditWriteInput {
  readonly publicationId: string;
  readonly fromStatus: PublicationStatus | null;
  readonly toStatus: PublicationStatus | null;
  readonly audit: PublicationAuditContext;
}

/**
 * Inserta el evento dentro de la transacción que cambia el estado. La
 * bitácora es inmutable: este helper solo crea filas, nunca actualiza.
 */
export async function writeAuditEvent(
  tx: Prisma.TransactionClient,
  input: AuditWriteInput,
): Promise<void> {
  await tx.publicationAuditEvent.create({
    data: {
      publicationId: input.publicationId,
      actorUserId: input.audit.actorUserId,
      action: input.audit.action,
      fromStatus: input.fromStatus,
      toStatus: input.toStatus,
      reason: input.audit.reason ?? null,
    },
  });
}
