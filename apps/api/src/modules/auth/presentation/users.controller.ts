import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../../shared/decorators.js';
import { CreateUserUseCase } from '../application/create-user.use-case.js';
import { DeactivateUserUseCase } from '../application/deactivate-user.use-case.js';
import { ListUserAuditUseCase } from '../application/list-user-audit.use-case.js';
import { ListUsersUseCase } from '../application/list-users.use-case.js';
import { ReactivateUserUseCase } from '../application/reactivate-user.use-case.js';
import { UpdateUserUseCase } from '../application/update-user.use-case.js';
import type { SafeUser, UserAuditEvent } from '../domain/user.entity.js';
import {
  createUserSchema,
  type CreateUserDto,
} from './schemas/create-user.schema.js';
import {
  deactivateUserSchema,
  type DeactivateUserDto,
} from './schemas/deactivate-user.schema.js';
import {
  updateUserSchema,
  type UpdateUserDto,
} from './schemas/update-user.schema.js';

/**
 * Gestión de cuentas desde el dashboard. Todo protegido por el guard global
 * y restringido a ADMIN dentro de los casos de uso (no en guards HTTP).
 */
@Controller('users')
export class UsersController {
  constructor(
    private readonly listUsers: ListUsersUseCase,
    private readonly createUser: CreateUserUseCase,
    private readonly updateUser: UpdateUserUseCase,
    private readonly deactivateUser: DeactivateUserUseCase,
    private readonly reactivateUser: ReactivateUserUseCase,
    private readonly listUserAudit: ListUserAuditUseCase,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ users: SafeUser[] }> {
    const users = await this.listUsers.execute({
      requester: {
        id: user.userId,
        role: user.role,
        brandId: user.brandId,
      },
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
      requester: {
        id: user.userId,
        role: user.role,
        brandId: user.brandId,
      },
    });
    return { user: created };
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body({ schema: updateUserSchema }) body: UpdateUserDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ user: SafeUser }> {
    const updated = await this.updateUser.execute({
      ...body,
      userId: id,
      requester: {
        id: user.userId,
        role: user.role,
        brandId: user.brandId,
      },
    });
    return { user: updated };
  }

  @Post(':id/deactivate')
  @HttpCode(HttpStatus.OK)
  async deactivate(
    @Param('id') id: string,
    @Body({ schema: deactivateUserSchema }) body: DeactivateUserDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ user: SafeUser }> {
    const reason =
      body.reason === undefined || body.reason === '' ? null : body.reason;
    const updated = await this.deactivateUser.execute({
      requester: {
        id: user.userId,
        role: user.role,
        brandId: user.brandId,
      },
      userId: id,
      reason,
    });
    return { user: updated };
  }

  @Post(':id/reactivate')
  @HttpCode(HttpStatus.OK)
  async reactivate(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ user: SafeUser }> {
    const updated = await this.reactivateUser.execute({
      requester: {
        id: user.userId,
        role: user.role,
        brandId: user.brandId,
      },
      userId: id,
    });
    return { user: updated };
  }

  @Get(':id/audit')
  async audit(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ events: UserAuditEvent[] }> {
    const events = await this.listUserAudit.execute({
      requester: {
        id: user.userId,
        role: user.role,
        brandId: user.brandId,
      },
      userId: id,
    });
    return { events };
  }
}
