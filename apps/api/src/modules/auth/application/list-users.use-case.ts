import { Inject, Injectable } from '@nestjs/common';
import { ForbiddenError } from '../../../shared/errors.js';
import { toSafeUser, type SafeUser } from '../domain/user.entity.js';
import {
  USERS_REPOSITORY,
  type UsersRepository,
} from '../domain/ports/users.repository.js';

export interface ListUsersInput {
  readonly requester: {
    readonly id: string;
    readonly role: string;
    readonly brandId: string | null;
  };
}

/** Lista las cuentas del dashboard. Solo un ADMIN puede consultarlas. */
@Injectable()
export class ListUsersUseCase {
  constructor(
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
  ) {}

  async execute(input: ListUsersInput): Promise<SafeUser[]> {
    if (input.requester.role !== 'ADMIN') {
      throw new ForbiddenError('Solo un administrador puede ver los usuarios');
    }
    const users = await this.users.findAll(input.requester.brandId);
    return users.map(toSafeUser);
  }
}
