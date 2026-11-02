import {
  ForbiddenError,
  UserNotFoundError,
} from '../../../../../src/shared/errors.js';
import { ReactivateUserUseCase } from '../../../../../src/modules/auth/application/reactivate-user.use-case.js';
import {
  BASE_USER,
  stubUsersRepository,
} from './test-stubs.js';

const ADMIN = { id: 'admin-1', role: 'ADMIN', brandId: null } as const;
const MARKETING = { id: 'user-1', role: 'MARKETING', brandId: 'brand-1' } as const;

describe('ReactivateUserUseCase', () => {
  it('reactivates an inactive user', async () => {
    const users = stubUsersRepository({
      findById: async () => ({ ...BASE_USER, isActive: false }),
      setActive: async () => ({ ...BASE_USER, isActive: true }),
    });
    const useCase = new ReactivateUserUseCase(users);

    const output = await useCase.execute({
      requester: ADMIN,
      userId: BASE_USER.id,
    });

    expect(output.isActive).toBe(true);
  });

  it('is idempotent for an active user', async () => {
    const useCase = new ReactivateUserUseCase(
      stubUsersRepository({ findById: async () => BASE_USER }),
    );

    const output = await useCase.execute({
      requester: ADMIN,
      userId: BASE_USER.id,
    });

    expect(output.isActive).toBe(true);
  });

  it('rejects non-admin requesters', async () => {
    const useCase = new ReactivateUserUseCase(stubUsersRepository());

    await expect(
      useCase.execute({ requester: MARKETING, userId: 'x' }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('rejects an unknown user', async () => {
    const useCase = new ReactivateUserUseCase(stubUsersRepository());

    await expect(
      useCase.execute({ requester: ADMIN, userId: 'missing' }),
    ).rejects.toBeInstanceOf(UserNotFoundError);
  });
});
