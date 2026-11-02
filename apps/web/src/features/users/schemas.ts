import { z } from 'zod';

/** Espeja `create-user.schema.ts` del backend (que siempre revalida). */
export const createUserSchema = z.object({
  name: z.string().trim().min(1, 'Nombre requerido').max(100),
  email: z.email('Correo inválido').max(254),
  password: z.string().min(8, 'Mínimo 8 caracteres').max(128),
  role: z.enum(['ADMIN', 'MARKETING']),
  brandId: z.string().min(1, 'Selecciona una marca'),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

export type UserRole = 'ADMIN' | 'MARKETING';
export type UserAuditAction = 'CREATED' | 'DEACTIVATED' | 'REACTIVATED';

export interface ManagedUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: UserRole;
  readonly brandId: string | null;
  readonly isActive: boolean;
  readonly deactivatedAt: string | null;
  readonly deactivatedById: string | null;
  readonly deactivatedBy: { readonly id: string; readonly name: string } | null;
  readonly createdAt: string;
}

export interface UserAuditEvent {
  readonly id: string;
  readonly targetUserId: string;
  readonly actorUserId: string | null;
  readonly actorName: string | null;
  readonly action: UserAuditAction;
  readonly reason: string | null;
  readonly createdAt: string;
}
