import {
  BrandNotFoundError,
  EmailAlreadyTakenError,
  ForbiddenError,
} from '../../../../../src/shared/errors.js';
import { CreateUserUseCase } from '../../../../../src/modules/auth/application/create-user.use-case.js';
import {
  BASE_USER,
  stubBrandLookup,
  stubPasswordHasher,
  stubUsersRepository,
} from './test-stubs.js';

const ADMIN = { id: 'admin-1', role: 'ADMIN', brandId: null } as const;
const MARKETING = {
  id: 'user-1',
  role: 'MARKETING',
  brandId: 'brand-1',
} as const;
const SCOPED_ADMIN = {
  id: 'admin-2',
  role: 'ADMIN',
  brandId: 'brand-1',
} as const;

describe('CreateUserUseCase', () => {
  it('creates a user with the requested role and a hashed password', async () => {
    const created: { email?: string; passwordHash?: string; role?: string }[] = [];
    const users = stubUsersRepository({
      create: async (data) => {
        created.push(data);
        return { ...BASE_USER, ...data };
      },
    });
    const useCase = new CreateUserUseCase(
      users,
      stubPasswordHasher(),
      stubBrandLookup(),
    );

    const output = await useCase.execute({
      requester: ADMIN,
      email: 'nuevo@postly.test',
      name: 'Nuevo',
      password: 'secreto-123',
      role: 'ADMIN',
      brandId: 'brand-1',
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
      stubBrandLookup(),
    );

    await expect(
      useCase.execute({
        requester: MARKETING,
        email: 'nuevo@postly.test',
        name: 'Nuevo',
        password: 'secreto-123',
        role: 'MARKETING',
        brandId: 'brand-1',
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('rejects a brand outside the requester scope and a missing brand', async () => {
    const scoped = new CreateUserUseCase(
      stubUsersRepository(),
      stubPasswordHasher(),
      stubBrandLookup(),
    );
    await expect(
      scoped.execute({
        requester: SCOPED_ADMIN,
        email: 'otra@postly.test',
        name: 'Otra marca',
        password: 'secreto-123',
        role: 'MARKETING',
        brandId: 'brand-2',
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    const missingBrand = new CreateUserUseCase(
      stubUsersRepository(),
      stubPasswordHasher(),
      stubBrandLookup({ exists: async () => false }),
    );
    await expect(
      missingBrand.execute({
        requester: ADMIN,
        email: 'nuevo@postly.test',
        name: 'Nuevo',
        password: 'secreto-123',
        role: 'MARKETING',
        brandId: 'brand-x',
      }),
    ).rejects.toBeInstanceOf(BrandNotFoundError);
  });

  it('rejects an already registered email', async () => {
    const useCase = new CreateUserUseCase(
      stubUsersRepository({ findByEmail: async () => BASE_USER }),
      stubPasswordHasher(),
      stubBrandLookup(),
    );

    await expect(
      useCase.execute({
        requester: ADMIN,
        email: BASE_USER.email,
        name: 'X',
        password: 'secreto-123',
        role: 'MARKETING',
        brandId: 'brand-1',
      }),
    ).rejects.toBeInstanceOf(EmailAlreadyTakenError);
  });
});
