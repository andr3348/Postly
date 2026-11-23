import { Inject, Injectable } from '@nestjs/common';
import { ForbiddenError } from '../../../shared/errors.js';
import type { PublicationAuditEvent } from '../domain/publication-audit.entity.js';
import {
  PUBLICATION_AUDIT_REPOSITORY,
  type PublicationAuditRepository,
} from '../domain/ports/publication-audit.repository.js';

export interface ListRecentAuditInput {
  readonly limit: number;
  readonly requester: {
    readonly id: string;
    readonly role: string;
    readonly brandId: string | null;
  };
}

/**
 * Últimos eventos de la marca para la vista ADMIN `/dashboard/audit`.
 * El ADMIN bootstrap global (`brandId = null`) ve todas las marcas.
 */
@Injectable()
export class ListRecentAuditUseCase {
  constructor(
    @Inject(PUBLICATION_AUDIT_REPOSITORY)
    private readonly audit: PublicationAuditRepository,
  ) {}

  async execute(input: ListRecentAuditInput): Promise<PublicationAuditEvent[]> {
    if (input.requester.role !== 'ADMIN') {
      throw new ForbiddenError(
        'Solo un administrador puede consultar la bitácora de publicaciones',
      );
    }
    return this.audit.listRecent({
      brandId: input.requester.brandId,
      limit: input.limit,
    });
  }
}
