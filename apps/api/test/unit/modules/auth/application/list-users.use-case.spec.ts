import { ForbiddenError } from '../../../../../src/shared/errors.js';
import { ListUsersUseCase } from '../../../../../src/modules/auth/application/list-users.use-case.js';
import { BASE_USER, stubUsersRepository } from './test-stubs.js';

const ADMIN = { id: 'admin-1', role: 'ADMIN', brandId: null } as const;
const MARKETING = { id: 'user-1', role: 'MARKETING', brandId: 'brand-1' } as const;

describe('ListUsersUseCase', () => {
  it('returns safe users without password hashes', async () => {
    const useCase = new ListUsersUseCase(
      stubUsersRepository({ findAll: async () => [BASE_USER] }),
    );

    const output = await useCase.execute({ requester: ADMIN });

    expect(output).toHaveLength(1);
    expect(output[0]).toMatchObject({ id: BASE_USER.id, email: BASE_USER.email });
    expect(output[0]).not.toHaveProperty('passwordHash');
  });

  it('rejects a requester that is not ADMIN', async () => {
    const useCase = new ListUsersUseCase(stubUsersRepository());

    await expect(
      useCase.execute({ requester: MARKETING }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
