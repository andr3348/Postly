import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service.js';
import type {
  User,
  UserAuditEvent,
  UserRole,
} from '../domain/user.entity.js';
import type {
  CreateUserData,
  SetUserActiveData,
  UpdateUserData,
  UsersRepository,
} from '../domain/ports/users.repository.js';

/**
 * Adaptador Prisma de `UsersRepository`.
 * Único lugar del módulo que conoce al cliente generado:
 * mapea el enum de Prisma a la unión del dominio en el borde.
 */
@Injectable()
export class PrismaUsersRepository implements UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByEmail(email: string): Promise<User | null> {
    const row = await this.prisma.client.user.findUnique({
      where: { email },
      include: deactivatedBySelect,
    });
    return row === null ? null : toDomainUser(row);
  }

  async findById(id: string): Promise<User | null> {
    const row = await this.prisma.client.user.findUnique({
      where: { id },
      include: deactivatedBySelect,
    });
    return row === null ? null : toDomainUser(row);
  }

  async findAll(brandId?: string | null): Promise<User[]> {
    const rows = await this.prisma.client.user.findMany({
      where:
        brandId === undefined || brandId === null
          ? {}
          : { brandId },
      orderBy: { createdAt: 'desc' },
      include: deactivatedBySelect,
    });
    return rows.map(toDomainUser);
  }

  async countActiveAdmins(): Promise<number> {
    return this.prisma.client.user.count({
      where: { role: 'ADMIN', isActive: true },
    });
  }

  async create(data: CreateUserData): Promise<User> {
    const row = await this.prisma.client.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: data.email,
          name: data.name,
          passwordHash: data.passwordHash,
          role: data.role ?? 'MARKETING',
          brandId: data.brandId,
          isActive: true,
        },
      });
      if (data.createdById !== undefined && data.createdById !== null) {
        await tx.userAuditLog.create({
          data: {
            targetUserId: created.id,
            actorUserId: data.createdById,
            action: 'CREATED',
          },
        });
      }
      return created;
    });
    return toDomainUser(row);
  }

  async update(id: string, data: UpdateUserData): Promise<User | null> {
    const existing = await this.prisma.client.user.findUnique({
      where: { id },
      select: { id: true },
    });
    if (existing === null) return null;

    const row = await this.prisma.client.user.update({
      where: { id },
      data: {
        ...(data.name === undefined ? {} : { name: data.name }),
        ...(data.role === undefined ? {} : { role: data.role }),
        ...(data.brandId === undefined ? {} : { brandId: data.brandId }),
        ...(data.passwordHash === undefined
          ? {}
          : { passwordHash: data.passwordHash }),
      },
      include: deactivatedBySelect,
    });
    return toDomainUser(row);
  }

  async setActive(data: SetUserActiveData): Promise<User | null> {
    return this.prisma.client.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id: data.userId },
        select: { id: true },
      });
      if (existing === null) return null;

      const updated = await tx.user.update({
        where: { id: data.userId },
        data: {
          isActive: data.isActive,
          deactivatedAt: data.isActive ? null : data.now,
          deactivatedById: data.isActive ? null : data.actorId,
        },
        include: deactivatedBySelect,
      });

      await tx.userAuditLog.create({
        data: {
          targetUserId: data.userId,
          actorUserId: data.actorId,
          action: data.isActive ? 'REACTIVATED' : 'DEACTIVATED',
          reason: data.reason,
        },
      });
      return toDomainUser(updated);
    });
  }

  async listAudit(targetUserId: string): Promise<UserAuditEvent[]> {
    const rows = await this.prisma.client.userAuditLog.findMany({
      where: { targetUserId },
      orderBy: { createdAt: 'desc' },
      include: {
        actorUser: { select: { id: true, name: true } },
      },
    });
    return rows.map((row) => ({
      id: row.id,
      targetUserId: row.targetUserId,
      actorUserId: row.actorUserId,
      actorName: row.actorUser?.name ?? null,
      action: toDomainAuditAction(row.action),
      reason: row.reason,
      createdAt: row.createdAt,
    }));
  }
}

const deactivatedBySelect = {
  deactivatedBy: { select: { id: true, name: true } },
} as const;

interface UserRow {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly passwordHash: string;
  readonly role: string;
  readonly brandId: string | null;
  readonly isActive: boolean;
  readonly deactivatedAt: Date | null;
  readonly deactivatedById: string | null;
  readonly deactivatedBy?: { id: string; name: string } | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

function toDomainUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    passwordHash: row.passwordHash,
    role: toDomainRole(row.role),
    brandId: row.brandId,
    isActive: row.isActive,
    deactivatedAt: row.deactivatedAt,
    deactivatedById: row.deactivatedById,
    deactivatedBy: row.deactivatedBy ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toDomainRole(role: string): UserRole {
  if (role === 'ADMIN' || role === 'MARKETING') {
    return role;
  }
  throw new Error(`[auth] Unknown role in database: ${role}`);
}

function toDomainAuditAction(
  action: string,
): UserAuditEvent['action'] {
  if (
    action === 'CREATED' ||
    action === 'DEACTIVATED' ||
    action === 'REACTIVATED'
  ) {
    return action;
  }
  throw new Error(`[auth] Unknown audit action in database: ${action}`);
}
