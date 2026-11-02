import { ForbiddenError } from '../../../../../src/shared/errors.js';
import { ListUserAuditUseCase } from '../../../../../src/modules/auth/application/list-user-audit.use-case.js';
import {
  BASE_USER,
  stubUsersRepository,
} from './test-stubs.js';

const ADMIN = { id: 'admin-1', role: 'ADMIN', brandId: null } as const;
const MARKETING = { id: 'user-1', role: 'MARKETING', brandId: 'brand-1' } as const;

describe('ListUserAuditUseCase', () => {
  it('returns the audit events for an existing user', async () => {
    const users = stubUsersRepository({
      findById: async () => BASE_USER,
      listAudit: async () => [
        {
          id: 'audit-1',
          targetUserId: BASE_USER.id,
          actorUserId: ADMIN.id,
          actorName: 'Admin',
          action: 'DEACTIVATED',
          reason: 'Baja',
          createdAt: new Date('2026-01-02T00:00:00Z'),
        },
      ],
    });
    const useCase = new ListUserAuditUseCase(users);

    const events = await useCase.execute({
      requester: ADMIN,
      userId: BASE_USER.id,
    });

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ action: 'DEACTIVATED', actorName: 'Admin' });
  });

  it('rejects non-admin requesters', async () => {
    const useCase = new ListUserAuditUseCase(stubUsersRepository());

    await expect(
      useCase.execute({ requester: MARKETING, userId: BASE_USER.id }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
