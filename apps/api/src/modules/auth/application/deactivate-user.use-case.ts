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
import {
  AUTH_SESSIONS_REPOSITORY,
  type AuthSessionsRepository,
} from '../domain/ports/auth-sessions.repository.js';

export interface DeactivateUserInput {
  readonly requester: {
    readonly id: string;
    readonly role: string;
    readonly brandId: string | null;
  };
  readonly userId: string;
  readonly reason: string | null;
}

/**
 * Desactiva una cuenta (soft delete). Solo ADMIN, nunca a sí mismo ni al
 * último ADMIN activo. Revoca todas las sesiones para cortar el acceso.
 */
@Injectable()
export class DeactivateUserUseCase {
  constructor(
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
    @Inject(AUTH_SESSIONS_REPOSITORY)
    private readonly sessions: AuthSessionsRepository,
  ) {}

  async execute(input: DeactivateUserInput): Promise<SafeUser> {
    if (input.requester.role !== 'ADMIN') {
      throw new ForbiddenError('Solo un administrador puede desactivar usuarios');
    }
    if (input.requester.id === input.userId) {
      throw new ForbiddenError('No puedes desactivar tu propia cuenta');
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
    if (!target.isActive) return toSafeUser(target);

    if (target.role === 'ADMIN') {
      const activeAdmins = await this.users.countActiveAdmins();
      if (activeAdmins <= 1) {
        throw new ForbiddenError(
          'No se puede desactivar al último administrador activo',
        );
      }
    }

    const now = new Date();
    const updated = await this.users.setActive({
      userId: input.userId,
      isActive: false,
      actorId: input.requester.id,
      reason: input.reason,
      now,
    });
    if (updated === null) throw new UserNotFoundError(input.userId);

    await this.sessions.revokeAllForUser(input.userId, now);
    return toSafeUser(updated);
  }
}
