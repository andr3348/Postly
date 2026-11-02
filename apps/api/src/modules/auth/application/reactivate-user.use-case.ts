import { Inject, Injectable } from '@nestjs/common';
import {
  ForbiddenError,
  UserNotFoundError,
} from '../../../shared/errors.js';
import { toSafeUser, type SafeUser } from '../domain/user.entity.js';
import {
  USERS_REPOSITORY,
  type UsersRepository,
} from '../domain/ports/users.repository.js';

export interface ReactivateUserInput {
  readonly requester: {
    readonly id: string;
    readonly role: string;
    readonly brandId: string | null;
  };
  readonly userId: string;
}

/** Reactiva una cuenta desactivada. Solo ADMIN. */
@Injectable()
export class ReactivateUserUseCase {
  constructor(
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
  ) {}

  async execute(input: ReactivateUserInput): Promise<SafeUser> {
    if (input.requester.role !== 'ADMIN') {
      throw new ForbiddenError('Solo un administrador puede reactivar usuarios');
    }

    const target = await this.users.findById(input.userId);
    if (target === null) throw new UserNotFoundError(input.userId);
    if (
      input.requester.brandId !== null &&
      target.brandId !== input.requester.brandId
    ) {
      throw new ForbiddenError('Ese usuario pertenece a otra marca.');
    }

    // Idempotente: repetir la acción no duplica auditoría.
    if (target.isActive) return toSafeUser(target);

    const updated = await this.users.setActive({
      userId: input.userId,
      isActive: true,
      actorId: input.requester.id,
      reason: null,
      now: new Date(),
    });
    if (updated === null) throw new UserNotFoundError(input.userId);
    return toSafeUser(updated);
  }
}
