import { Inject, Injectable } from '@nestjs/common';
import {
  BrandNotFoundError,
  EmailAlreadyTakenError,
  ForbiddenError,
} from '../../../shared/errors.js';
import {
  toSafeUser,
  type SafeUser,
  type UserRole,
} from '../domain/user.entity.js';
import {
  USERS_REPOSITORY,
  type UsersRepository,
} from '../domain/ports/users.repository.js';
import {
  PASSWORD_HASHER,
  type PasswordHasher,
} from '../domain/ports/password-hasher.port.js';
import {
  BRAND_LOOKUP,
  type BrandLookup,
} from '../domain/ports/brand-lookup.port.js';

export interface CreateUserInput {
  readonly requester: {
    readonly id: string;
    readonly role: string;
    readonly brandId: string | null;
  };
  readonly email: string;
  readonly name: string;
  readonly password: string;
  readonly role: UserRole;
  /** Obligatorio para MARKETING; ignorado para ADMIN (siempre global). */
  readonly brandId?: string;
}

/**
 * Crea una cuenta desde el dashboard. Solo un ADMIN puede hacerlo y el
 * usuario creado no inicia sesión: después entrará con `POST /auth/login`.
 */
@Injectable()
export class CreateUserUseCase {
  constructor(
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    @Inject(BRAND_LOOKUP) private readonly brands: BrandLookup,
  ) {}

  async execute(input: CreateUserInput): Promise<SafeUser> {
    if (input.requester.role !== 'ADMIN') {
      throw new ForbiddenError('Solo un administrador puede crear usuarios');
    }
    const brandId = input.role === 'ADMIN' ? null : input.brandId;
    if (brandId === undefined || brandId === '') {
      throw new ForbiddenError(
        'Un usuario MARKETING debe pertenecer a una marca.',
      );
    }
    if (
      input.requester.brandId !== null &&
      brandId !== input.requester.brandId
    ) {
      throw new ForbiddenError(
        'Tu cuenta está limitada a una marca; no puedes crear usuarios en otra.',
      );
    }
    if (brandId !== null && !(await this.brands.exists(brandId))) {
      throw new BrandNotFoundError(brandId);
    }

    const existing = await this.users.findByEmail(input.email);
    if (existing !== null) throw new EmailAlreadyTakenError(input.email);

    const passwordHash = await this.hasher.hash(input.password);
    const user = await this.users.create({
      email: input.email,
      name: input.name,
      passwordHash,
      role: input.role,
      brandId,
      createdById: input.requester.id,
    });
    return toSafeUser(user);
  }
}
