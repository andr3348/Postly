/**
 * Entidad de dominio `User`.
 *
 * Tipo puro: no importa nada de Prisma, Nest ni ninguna librería.
 * El rol se modela como unión local para no acoplar el dominio
 * al cliente generado (el adaptador mapea en el borde).
 */
export type UserRole = 'ADMIN' | 'MARKETING';

/** Acción registrada en el historial de cuentas. */
export type UserAuditAction = 'CREATED' | 'DEACTIVATED' | 'REACTIVATED';

export interface User {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly passwordHash: string;
  readonly role: UserRole;
  /** Marca asignada; `null` solo para el ADMIN bootstrap global. */
  readonly brandId: string | null;
  /** Soft delete: false bloquea login/refresh y se conserva el historial. */
  readonly isActive: boolean;
  readonly deactivatedAt: Date | null;
  readonly deactivatedById: string | null;
  /** Proyección de solo lectura para mostrar quién desactivó la cuenta. */
  readonly deactivatedBy: { readonly id: string; readonly name: string } | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/** Proyección segura: nunca exponer `passwordHash` fuera del dominio. */
export type SafeUser = Omit<User, 'passwordHash'>;

export function toSafeUser(user: User): SafeUser {
  const { passwordHash: _passwordHash, ...safe } = user;
  return safe;
}

/** Evento inmutable de auditoría de cuentas. */
export interface UserAuditEvent {
  readonly id: string;
  readonly targetUserId: string;
  readonly actorUserId: string | null;
  readonly actorName: string | null;
  readonly action: UserAuditAction;
  readonly reason: string | null;
  readonly createdAt: Date;
}
