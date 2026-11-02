import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../../shared/decorators.js';
import { CreateUserUseCase } from '../application/create-user.use-case.js';
import { ListUsersUseCase } from '../application/list-users.use-case.js';
import type { SafeUser } from '../domain/user.entity.js';
import {
  createUserSchema,
  type CreateUserDto,
} from './schemas/create-user.schema.js';

/**
 * Gestión de cuentas desde el dashboard. Todo protegido por el guard global
 * y restringido a ADMIN dentro de los casos de uso (no en guards HTTP).
 */
@Controller('users')
export class UsersController {
  constructor(
    private readonly listUsers: ListUsersUseCase,
    private readonly createUser: CreateUserUseCase,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ users: SafeUser[] }> {
    const users = await this.listUsers.execute({
      requester: { id: user.userId, role: user.role },
    });
    return { users };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body({ schema: createUserSchema }) body: CreateUserDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ user: SafeUser }> {
    const created = await this.createUser.execute({
      ...body,
      requester: { id: user.userId, role: user.role },
    });
    return { user: created };
  }
}
