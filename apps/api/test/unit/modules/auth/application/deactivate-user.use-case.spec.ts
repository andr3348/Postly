import {
  ForbiddenError,
  UserNotFoundError,
} from '../../../../../src/shared/errors.js';
import { DeactivateUserUseCase } from '../../../../../src/modules/auth/application/deactivate-user.use-case.js';
import {
  BASE_USER,
  stubAuthSessionsRepository,
  stubUsersRepository,
} from './test-stubs.js';

const ADMIN = { id: 'admin-1', role: 'ADMIN', brandId: null } as const;
const MARKETING = { id: 'user-1', role: 'MARKETING', brandId: 'brand-1' } as const;

describe('DeactivateUserUseCase', () => {
  it('deactivates a user, audits the action and revokes sessions', async () => {
    let revokedUserId: string | undefined;
    let auditReason: string | null | undefined;
    const users = stubUsersRepository({
      findById: async () => BASE_USER,
      setActive: async (data) => {
        auditReason = data.reason;
        return {
          ...BASE_USER,
          isActive: false,
          deactivatedAt: data.now,
          deactivatedById: data.actorId,
        };
      },
    });
    const sessions = stubAuthSessionsRepository({
      revokeAllForUser: async (userId) => {
        revokedUserId = userId;
        return 1;
      },
    });
    const useCase = new DeactivateUserUseCase(users, sessions);

    const output = await useCase.execute({
      requester: ADMIN,
      userId: BASE_USER.id,
      reason: 'Baja solicitada',
    });

    expect(output.isActive).toBe(false);
    expect(revokedUserId).toBe(BASE_USER.id);
    expect(auditReason).toBe('Baja solicitada');
  });

  it('is idempotent for an already inactive user', async () => {
    const users = stubUsersRepository({
      findById: async () => ({ ...BASE_USER, isActive: false }),
    });
    const useCase = new DeactivateUserUseCase(
      users,
      stubAuthSessionsRepository(),
    );

    const output = await useCase.execute({
      requester: ADMIN,
      userId: BASE_USER.id,
      reason: null,
    });

    expect(output.isActive).toBe(false);
  });

  it('rejects non-admin requesters', async () => {
    const useCase = new DeactivateUserUseCase(
      stubUsersRepository(),
      stubAuthSessionsRepository(),
    );

    await expect(
      useCase.execute({ requester: MARKETING, userId: 'x', reason: null }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('does not allow deactivating yourself', async () => {
    const useCase = new DeactivateUserUseCase(
      stubUsersRepository(),
      stubAuthSessionsRepository(),
    );

    await expect(
      useCase.execute({ requester: ADMIN, userId: ADMIN.id, reason: null }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('does not allow deactivating the last active admin', async () => {
    const users = stubUsersRepository({
      findById: async () => ({ ...BASE_USER, role: 'ADMIN' }),
      countActiveAdmins: async () => 1,
    });
    const useCase = new DeactivateUserUseCase(
      users,
      stubAuthSessionsRepository(),
    );

    await expect(
      useCase.execute({ requester: ADMIN, userId: BASE_USER.id, reason: null }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('rejects an unknown user', async () => {
    const useCase = new DeactivateUserUseCase(
      stubUsersRepository(),
      stubAuthSessionsRepository(),
    );

    await expect(
      useCase.execute({ requester: ADMIN, userId: 'missing', reason: null }),
    ).rejects.toBeInstanceOf(UserNotFoundError);
  });
});
