import {
  EmailAlreadyTakenError,
  ForbiddenError,
} from '../../../../../src/shared/errors.js';
import { CreateUserUseCase } from '../../../../../src/modules/auth/application/create-user.use-case.js';
import {
  BASE_USER,
  stubPasswordHasher,
  stubUsersRepository,
} from './test-stubs.js';

const ADMIN = { id: 'admin-1', role: 'ADMIN' } as const;
const MARKETING = { id: 'user-1', role: 'MARKETING' } as const;

describe('CreateUserUseCase', () => {
  it('creates a user with the requested role and a hashed password', async () => {
    const created: { email?: string; passwordHash?: string; role?: string }[] = [];
    const users = stubUsersRepository({
      create: async (data) => {
        created.push(data);
        return { ...BASE_USER, ...data };
      },
    });
    const useCase = new CreateUserUseCase(users, stubPasswordHasher());

    const output = await useCase.execute({
      requester: ADMIN,
      email: 'nuevo@postly.test',
      name: 'Nuevo',
      password: 'secreto-123',
      role: 'ADMIN',
    });

    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({
      email: 'nuevo@postly.test',
      role: 'ADMIN',
    });
    expect(created[0]?.passwordHash).toBe('hashed:secreto-123');
    expect(output).toMatchObject({
      email: 'nuevo@postly.test',
      name: 'Nuevo',
      role: 'ADMIN',
    });
    expect(output).not.toHaveProperty('passwordHash');
  });

  it('rejects a requester that is not ADMIN', async () => {
    const useCase = new CreateUserUseCase(
      stubUsersRepository(),
      stubPasswordHasher(),
    );

    await expect(
      useCase.execute({
        requester: MARKETING,
        email: 'nuevo@postly.test',
        name: 'Nuevo',
        password: 'secreto-123',
        role: 'MARKETING',
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('rejects an already registered email', async () => {
    const useCase = new CreateUserUseCase(
      stubUsersRepository({ findByEmail: async () => BASE_USER }),
      stubPasswordHasher(),
    );

    await expect(
      useCase.execute({
        requester: ADMIN,
        email: BASE_USER.email,
        name: 'X',
        password: 'secreto-123',
        role: 'MARKETING',
      }),
    ).rejects.toBeInstanceOf(EmailAlreadyTakenError);
  });
});
