import {
  ForbiddenError,
  InvalidPublicationTransitionError,
  PublicationWithoutTargetsError,
} from '../../../../src/shared/errors.js';
import { ApprovePublicationUseCase } from '../../../../src/modules/publications/application/approve-publication.use-case.js';
import {
  ADMIN,
  BASE_PUBLICATION,
  BASE_TARGET,
  MARKETING,
  stubPublicationsRepository,
  stubPublicationTargetsRepository,
} from './test-stubs.js';

const PENDING = { ...BASE_PUBLICATION, status: 'PENDING_APPROVAL' as const };

/** Destinos mínimos para aprobar: el caso de uso exige ≥1 canal. */
function stubTargets() {
  return stubPublicationTargetsRepository({
    findByPublication: async () => [BASE_TARGET],
  });
}

describe('ApprovePublicationUseCase', () => {
  const scheduledAt = new Date('2026-10-01T09:00:00Z');

  it('approves PENDING_APPROVAL as admin with audit + schedule', async () => {
    const updates: Array<{ audit?: unknown }> = [];
    const publications = stubPublicationsRepository({
      findById: async () => PENDING,
      update: async (id, data) => {
        updates.push(data);
        return { ...PENDING, id, ...data };
      },
    });

    const publication = await new ApprovePublicationUseCase(publications, stubTargets()).execute({
      id: PENDING.id,
      scheduledAt,
      requester: ADMIN,
    });

    expect(publication).toMatchObject({
      status: 'SCHEDULED',
      scheduledAt,
      approvedById: ADMIN.id,
    });
    expect(publication.approvedAt).toBeInstanceOf(Date);
    expect(updates[0]?.audit).toMatchObject({
      actorUserId: ADMIN.id,
      action: 'APPROVED',
    });
  });

  it('forbids marketing from approving', async () => {
    const publications = stubPublicationsRepository({
      findById: async () => PENDING,
    });

    await expect(
      new ApprovePublicationUseCase(publications, stubTargets()).execute({
        id: PENDING.id,
        scheduledAt,
        requester: MARKETING,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('rejects approve from DRAFT', async () => {
    const publications = stubPublicationsRepository({
      findById: async () => BASE_PUBLICATION,
    });

    await expect(
      new ApprovePublicationUseCase(publications, stubTargets()).execute({
        id: BASE_PUBLICATION.id,
        scheduledAt,
        requester: ADMIN,
      }),
    ).rejects.toBeInstanceOf(InvalidPublicationTransitionError);
  });

  it('rejects approving a publication without targets', async () => {
    const publications = stubPublicationsRepository({
      findById: async () => PENDING,
    });
    const targets = stubPublicationTargetsRepository(); // findByPublication → []

    await expect(
      new ApprovePublicationUseCase(publications, targets).execute({
        id: PENDING.id,
        scheduledAt,
        requester: ADMIN,
      }),
    ).rejects.toBeInstanceOf(PublicationWithoutTargetsError);
  });
});
