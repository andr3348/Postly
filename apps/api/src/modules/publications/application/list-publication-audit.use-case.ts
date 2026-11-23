import { Inject, Injectable } from '@nestjs/common';
import {
  ForbiddenError,
  PublicationNotFoundError,
} from '../../../shared/errors.js';
import type { PublicationAuditEvent } from '../domain/publication-audit.entity.js';
import {
  PUBLICATION_AUDIT_REPOSITORY,
  type PublicationAuditFilters,
  type PublicationAuditRepository,
} from '../domain/ports/publication-audit.repository.js';
import {
  PUBLICATIONS_REPOSITORY,
  type PublicationsRepository,
} from '../domain/ports/publications.repository.js';

export interface ListPublicationAuditInput {
  readonly publicationId: string;
  readonly requester: {
    readonly id: string;
    readonly role: string;
    readonly brandId: string | null;
  };
  readonly filters?: PublicationAuditFilters;
}

/** Bitácora cronológica de una publicación. Solo ADMIN. */
@Injectable()
export class ListPublicationAuditUseCase {
  constructor(
    @Inject(PUBLICATIONS_REPOSITORY)
    private readonly publications: PublicationsRepository,
    @Inject(PUBLICATION_AUDIT_REPOSITORY)
    private readonly audit: PublicationAuditRepository,
  ) {}

  async execute(input: ListPublicationAuditInput): Promise<PublicationAuditEvent[]> {
    if (input.requester.role !== 'ADMIN') {
      throw new ForbiddenError(
        'Solo un administrador puede consultar la bitácora de publicaciones',
      );
    }
    const publication = await this.publications.findById(input.publicationId);
    if (publication === null) {
      throw new PublicationNotFoundError(input.publicationId);
    }
    if (
      input.requester.brandId !== null &&
      publication.brandId !== input.requester.brandId
    ) {
      throw new ForbiddenError('Esa publicación pertenece a otra marca.');
    }
    return this.audit.listByPublication(input.publicationId, input.filters);
  }
}
