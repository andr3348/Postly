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
 * Reglas:
 * - solo ADMIN, y un ADMIN scoped solo edita usuarios de su marca;
 * - nadie cambia su propio rol ni su propia marca;
 * - no se degrada al último ADMIN activo;
 * - la marca destino debe existir.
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
      input.brandId !== undefined &&
      input.brandId !== input.requester.brandId
    ) {
      throw new ForbiddenError(
        'Tu cuenta está limitada a una marca; no puedes asignar otra.',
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
    if (
      target.isActive &&
      target.role === 'ADMIN' &&
      input.role === 'MARKETING'
    ) {
      const activeAdmins = await this.users.countActiveAdmins();
      if (activeAdmins <= 1) {
        throw new ForbiddenError(
          'Debe existir al menos un administrador activo.',
        );
      }
    }
    if (input.brandId !== undefined) {
      if (!(await this.brands.exists(input.brandId))) {
        throw new BrandNotFoundError(input.brandId);
      }
    }

    const passwordHash =
      input.password === undefined || input.password === ''
        ? undefined
        : await this.hasher.hash(input.password);

    const updated = await this.users.update(input.userId, {
      ...(input.name === undefined ? {} : { name: input.name }),
      ...(input.role === undefined ? {} : { role: input.role }),
      ...(input.brandId === undefined ? {} : { brandId: input.brandId }),
      ...(passwordHash === undefined ? {} : { passwordHash }),
    });
    if (updated === null) throw new UserNotFoundError(input.userId);
    return toSafeUser(updated);
  }
}
