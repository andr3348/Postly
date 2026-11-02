import type {
  User,
  UserAuditEvent,
  UserRole,
} from '../user.entity.js';

/** Datos mínimos para crear un usuario (el hash ya viene calculado). */
export interface CreateUserData {
  readonly email: string;
  readonly name: string;
  readonly passwordHash: string;
  readonly role?: UserRole;
  /** Marca a la que pertenece la cuenta; `null` para ADMIN global. */
  readonly brandId: string | null;
  /** ADMIN que crea la cuenta; se registra en `UserAuditLog`. */
  readonly createdById?: string | null;
}

/** Cambio de estado con su evento de auditoría (misma transacción). */
/** Campos editables de una cuenta (email inmutable). */
export interface UpdateUserData {
  readonly name?: string;
  readonly role?: UserRole;
  readonly brandId?: string | null;
  readonly passwordHash?: string;
}

export interface SetUserActiveData {
  readonly userId: string;
  readonly isActive: boolean;
  readonly actorId: string;
  readonly reason: string | null;
  readonly now: Date;
}

/**
 * Puerto de persistencia de usuarios.
 * El adaptador vive en `infrastructure/` (hoy: Prisma).
 */
export interface UsersRepository {
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  /** `brandId` acota el listado al scope del ADMIN que consulta. */
  findAll(brandId?: string | null): Promise<User[]>;
  countActiveAdmins(): Promise<number>;
  create(data: CreateUserData): Promise<User>;
  /** Devuelve `null` si el usuario no existe. */
  update(id: string, data: UpdateUserData): Promise<User | null>;
  /** Devuelve `null` si el usuario no existe. */
  setActive(data: SetUserActiveData): Promise<User | null>;
  listAudit(targetUserId: string): Promise<UserAuditEvent[]>;
}

export const USERS_REPOSITORY: unique symbol = Symbol('UsersRepository');
