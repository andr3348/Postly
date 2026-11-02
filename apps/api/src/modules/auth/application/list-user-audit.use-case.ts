import { Inject, Injectable } from '@nestjs/common';
import {
  ForbiddenError,
  UserNotFoundError,
} from '../../../shared/errors.js';
import type { UserAuditEvent } from '../domain/user.entity.js';
import {
  USERS_REPOSITORY,
  type UsersRepository,
} from '../domain/ports/users.repository.js';

export interface ListUserAuditInput {
  readonly requester: {
    readonly id: string;
    readonly role: string;
    readonly brandId: string | null;
  };
  readonly userId: string;
}

/** Historial de creación/desactivación/reactivación. Solo ADMIN. */
@Injectable()
export class ListUserAuditUseCase {
  constructor(
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
  ) {}

  async execute(input: ListUserAuditInput): Promise<UserAuditEvent[]> {
    if (input.requester.role !== 'ADMIN') {
      throw new ForbiddenError(
        'Solo un administrador puede ver el historial de usuarios',
      );
    }
    const target = await this.users.findById(input.userId);
    if (target === null) throw new UserNotFoundError(input.userId);
    if (
      input.requester.brandId !== null &&
      target.brandId !== input.requester.brandId
    ) {
      throw new ForbiddenError('Ese usuario pertenece a otra marca.');
    }
    return this.users.listAudit(input.userId);
  }
}
