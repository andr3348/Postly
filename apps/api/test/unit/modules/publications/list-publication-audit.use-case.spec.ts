import {
  ForbiddenError,
  PublicationNotFoundError,
} from '../../../../src/shared/errors.js';
import { ListPublicationAuditUseCase } from '../../../../src/modules/publications/application/list-publication-audit.use-case.js';
import { ListRecentAuditUseCase } from '../../../../src/modules/publications/application/list-recent-audit.use-case.js';
import {
  ADMIN,
  BASE_AUDIT_EVENT,
  BASE_PUBLICATION,
  MARKETING,
  stubPublicationAuditRepository,
  stubPublicationsRepository,
} from './test-stubs.js';

function publications() {
  return stubPublicationsRepository({ findById: async () => BASE_PUBLICATION });
}

const GLOBAL_ADMIN = { id: ADMIN.id, role: 'ADMIN', brandId: null };
const SCOPED_ADMIN = { id: ADMIN.id, role: 'ADMIN', brandId: BASE_PUBLICATION.brandId };
const OTHER_BRAND_ADMIN = { id: ADMIN.id, role: 'ADMIN', brandId: 'brand-2' };

describe('ListPublicationAuditUseCase', () => {
  it('returns the chronological events for an admin', async () => {
    const audit = stubPublicationAuditRepository();
    const useCase = new ListPublicationAuditUseCase(
      publications(),
      audit,
    );

    const events = await useCase.execute({
      publicationId: BASE_PUBLICATION.id,
      requester: GLOBAL_ADMIN,
    });

    expect(events).toEqual([BASE_AUDIT_EVENT]);
  });

  it('forbids MARKETING from reading the audit log', async () => {
    const useCase = new ListPublicationAuditUseCase(
      publications(),
      stubPublicationAuditRepository(),
    );

    await expect(
      useCase.execute({
        publicationId: BASE_PUBLICATION.id,
        requester: { ...MARKETING, brandId: BASE_PUBLICATION.brandId },
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('returns 404 when the publication does not exist', async () => {
    const useCase = new ListPublicationAuditUseCase(
      stubPublicationsRepository({ findById: async () => null }),
      stubPublicationAuditRepository(),
    );

    await expect(
      useCase.execute({
        publicationId: 'missing',
        requester: GLOBAL_ADMIN,
      }),
    ).rejects.toBeInstanceOf(PublicationNotFoundError);
  });

  it('rejects a scoped admin from another brand', async () => {
    const useCase = new ListPublicationAuditUseCase(
      publications(),
      stubPublicationAuditRepository(),
    );

    await expect(
      useCase.execute({
        publicationId: BASE_PUBLICATION.id,
        requester: OTHER_BRAND_ADMIN,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('allows a scoped admin from the same brand', async () => {
    const useCase = new ListPublicationAuditUseCase(
      publications(),
      stubPublicationAuditRepository(),
    );

    await expect(
      useCase.execute({
        publicationId: BASE_PUBLICATION.id,
        requester: SCOPED_ADMIN,
      }),
    ).resolves.toEqual([BASE_AUDIT_EVENT]);
  });
});

describe('ListRecentAuditUseCase', () => {
  it('passes the brand scope and limit to the repository', async () => {
    const listRecent = vi.fn(async () => [BASE_AUDIT_EVENT]);
    const useCase = new ListRecentAuditUseCase(
      stubPublicationAuditRepository({ listRecent }),
    );

    const events = await useCase.execute({
      limit: 25,
      requester: SCOPED_ADMIN,
    });

    expect(events).toEqual([BASE_AUDIT_EVENT]);
    expect(listRecent).toHaveBeenCalledWith({
      brandId: BASE_PUBLICATION.brandId,
      limit: 25,
    });
  });

  it('forbids MARKETING from the global audit view', async () => {
    const useCase = new ListRecentAuditUseCase(stubPublicationAuditRepository());

    await expect(
      useCase.execute({
        limit: 25,
        requester: { ...MARKETING, brandId: null },
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
