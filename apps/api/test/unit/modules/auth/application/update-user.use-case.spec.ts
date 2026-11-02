import {
  BrandNotFoundError,
  ForbiddenError,
  UserNotFoundError,
} from '../../../../../src/shared/errors.js';
import { UpdateUserUseCase } from '../../../../../src/modules/auth/application/update-user.use-case.js';
import type { UpdateUserData } from '../../../../../src/modules/auth/domain/ports/users.repository.js';
import {
  BASE_USER,
  stubBrandLookup,
  stubPasswordHasher,
  stubUsersRepository,
} from './test-stubs.js';

const ADMIN = { id: 'admin-1', role: 'ADMIN', brandId: null } as const;
const SCOPED_ADMIN = {
  id: 'admin-2',
  role: 'ADMIN',
  brandId: 'brand-1',
} as const;

describe('UpdateUserUseCase', () => {
  it('updates name, role, brand and password', async () => {
    let updated: UpdateUserData | undefined;
    const users = stubUsersRepository({
      findById: async () => BASE_USER,
      countActiveAdmins: async () => 2,
      update: async (_id, data) => {
        updated = data;
        return { ...BASE_USER, ...data };
      },
    });
    const useCase = new UpdateUserUseCase(
      users,
      stubPasswordHasher(),
      stubBrandLookup(),
    );

    const output = await useCase.execute({
      requester: ADMIN,
      userId: BASE_USER.id,
      name: 'Nombre editado',
      role: 'MARKETING',
      brandId: 'brand-2',
      password: 'nueva-clave-123',
    });

    expect(updated).toMatchObject({
      name: 'Nombre editado',
      role: 'MARKETING',
      brandId: 'brand-2',
      passwordHash: 'hashed:nueva-clave-123',
    });
    expect(output).not.toHaveProperty('passwordHash');
  });

  it('rejects cross-brand edits and missing targets', async () => {
    const scoped = new UpdateUserUseCase(
      stubUsersRepository({
        findById: async () => ({ ...BASE_USER, brandId: 'brand-2' }),
      }),
      stubPasswordHasher(),
      stubBrandLookup(),
    );
    await expect(
      scoped.execute({
        requester: SCOPED_ADMIN,
        userId: BASE_USER.id,
        name: 'Intrusa',
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    const missing = new UpdateUserUseCase(
      stubUsersRepository({ findById: async () => null }),
      stubPasswordHasher(),
      stubBrandLookup(),
    );
    await expect(
      missing.execute({
        requester: ADMIN,
        userId: 'missing',
        name: 'X',
      }),
    ).rejects.toBeInstanceOf(UserNotFoundError);
  });

  it('protects self changes and the last active admin', async () => {
    const self = new UpdateUserUseCase(
      stubUsersRepository({
        findById: async () => ({ ...BASE_USER, id: ADMIN.id, role: 'ADMIN' }),
      }),
      stubPasswordHasher(),
      stubBrandLookup(),
    );
    await expect(
      self.execute({
        requester: ADMIN,
        userId: ADMIN.id,
        role: 'MARKETING',
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    const lastAdmin = new UpdateUserUseCase(
      stubUsersRepository({
        findById: async () => ({ ...BASE_USER, role: 'ADMIN' }),
        countActiveAdmins: async () => 1,
      }),
      stubPasswordHasher(),
      stubBrandLookup(),
    );
    await expect(
      lastAdmin.execute({
        requester: { ...ADMIN, id: 'other-admin' },
        userId: BASE_USER.id,
        role: 'MARKETING',
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('keeps ADMIN global and requires a brand when demoting to MARKETING', async () => {
    let updated: UpdateUserData | undefined;
    const users = stubUsersRepository({
      findById: async () => ({ ...BASE_USER, role: 'ADMIN', brandId: null }),
      countActiveAdmins: async () => 2,
      update: async (_id, data) => {
        updated = data;
        return { ...BASE_USER, ...data };
      },
    });
    const useCase = new UpdateUserUseCase(
      users,
      stubPasswordHasher(),
      stubBrandLookup(),
    );

    await expect(
      useCase.execute({
        requester: ADMIN,
        userId: BASE_USER.id,
        role: 'ADMIN',
        brandId: 'brand-2',
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      useCase.execute({
        requester: ADMIN,
        userId: BASE_USER.id,
        role: 'MARKETING',
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    const demoted = await useCase.execute({
      requester: ADMIN,
      userId: BASE_USER.id,
      role: 'MARKETING',
      brandId: 'brand-2',
    });
    expect(updated).toMatchObject({ role: 'MARKETING', brandId: 'brand-2' });
    expect(demoted.brandId).toBe('brand-2');

    const promoted = await new UpdateUserUseCase(
      stubUsersRepository({
        findById: async () => BASE_USER,
        update: async (_id, data) => {
          updated = data;
          return { ...BASE_USER, ...data };
        },
      }),
      stubPasswordHasher(),
      stubBrandLookup(),
    ).execute({
      requester: ADMIN,
      userId: BASE_USER.id,
      role: 'ADMIN',
    });
    expect(updated).toMatchObject({ role: 'ADMIN', brandId: null });
    expect(promoted.brandId).toBeNull();
  });

  it('rejects a brand that does not exist', async () => {
    const useCase = new UpdateUserUseCase(
      stubUsersRepository({ findById: async () => BASE_USER }),
      stubPasswordHasher(),
      stubBrandLookup({ exists: async () => false }),
    );
    await expect(
      useCase.execute({
        requester: ADMIN,
        userId: BASE_USER.id,
        brandId: 'missing-brand',
      }),
    ).rejects.toBeInstanceOf(BrandNotFoundError);
  });
});
