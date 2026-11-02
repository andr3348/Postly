import { Inject, Injectable } from '@nestjs/common';
import {
  BrandNotFoundError,
  ForbiddenError,
  UserNotFoundError,
} from '../../../shared/errors.js';
import {
  toSafeUser,
  type SafeUser,
  type UserRole,
} from '../domain/user.entity.js';
import {
  BRAND_LOOKUP,
  type BrandLookup,
} from '../domain/ports/brand-lookup.port.js';
import {
  USERS_REPOSITORY,
  type UsersRepository,
} from '../domain/ports/users.repository.js';
import {
  PASSWORD_HASHER,
  type PasswordHasher,
} from '../domain/ports/password-hasher.port.js';

export interface UpdateUserInput {
  readonly requester: {
    readonly id: string;
    readonly role: string;
    readonly brandId: string | null;
  };
  readonly userId: string;
  readonly name?: string;
  readonly role?: UserRole;
  readonly brandId?: string;
  /** Vacío/ausente = conservar la contraseña actual. */
  readonly password?: string;
}

/**
 * Edición de una cuenta desde el dashboard. El email es inmutable.
 *
 * Regla de pertenencia: ADMIN siempre es global (`brandId = null`);
 * MARKETING siempre tiene exactamente una marca. Al degradar un ADMIN a
 * MARKETING se exige marca; al promover MARKETING a ADMIN se limpia.
 */
@Injectable()
export class UpdateUserUseCase {
  constructor(
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    @Inject(BRAND_LOOKUP) private readonly brands: BrandLookup,
  ) {}

  async execute(input: UpdateUserInput): Promise<SafeUser> {
    if (input.requester.role !== 'ADMIN') {
      throw new ForbiddenError('Solo un administrador puede editar usuarios');
    }

    const target = await this.users.findById(input.userId);
    if (target === null) throw new UserNotFoundError(input.userId);

    if (
      input.requester.brandId !== null &&
      target.brandId !== input.requester.brandId
    ) {
      throw new ForbiddenError('Ese usuario pertenece a otra marca.');
    }
    if (
      input.requester.brandId !== null &&
      (target.role === 'ADMIN' || input.role === 'ADMIN')
    ) {
      throw new ForbiddenError(
        'Solo el ADMIN global puede gestionar cuentas ADMIN.',
      );
    }
    if (
      target.id === input.requester.id &&
      input.role !== undefined &&
      input.role !== target.role
    ) {
      throw new ForbiddenError('No puedes cambiar tu propio rol.');
    }
    if (
      target.id === input.requester.id &&
      input.brandId !== undefined &&
      input.brandId !== target.brandId
    ) {
      throw new ForbiddenError('No puedes cambiar tu propia marca.');
    }

    const nextRole = input.role ?? target.role;
    if (nextRole === 'ADMIN' && input.brandId !== undefined) {
      throw new ForbiddenError(
        'Un administrador es global y no puede pertenecer a una marca.',
      );
    }
    if (
      target.isActive &&
      target.role === 'ADMIN' &&
      nextRole === 'MARKETING'
    ) {
      const activeAdmins = await this.users.countActiveAdmins();
      if (activeAdmins <= 1) {
        throw new ForbiddenError(
          'Debe existir al menos un administrador activo.',
        );
      }
    }

    let nextBrandId: string | null = null;
    if (nextRole === 'MARKETING') {
      const candidate = input.brandId ?? target.brandId;
      if (candidate === null) {
        throw new ForbiddenError(
          'Un usuario MARKETING debe pertenecer a una marca.',
        );
      }
      nextBrandId = candidate;
      if (!(await this.brands.exists(nextBrandId))) {
        throw new BrandNotFoundError(nextBrandId);
      }
    }

    const passwordHash =
      input.password === undefined || input.password === ''
        ? undefined
        : await this.hasher.hash(input.password);

    const updated = await this.users.update(input.userId, {
      ...(input.name === undefined ? {} : { name: input.name }),
      role: nextRole,
      brandId: nextBrandId,
      ...(passwordHash === undefined ? {} : { passwordHash }),
    });
    if (updated === null) throw new UserNotFoundError(input.userId);
    return toSafeUser(updated);
  }
}
