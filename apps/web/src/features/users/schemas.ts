import { z } from 'zod';

/** Espeja `create-user.schema.ts` del backend (que siempre revalida). */
export const createUserSchema = z
  .object({
    name: z.string().trim().min(1, 'Nombre requerido').max(100),
    email: z.email('Correo inválido').max(254),
    password: z.string().min(8, 'Mínimo 8 caracteres').max(128),
    role: z.enum(['ADMIN', 'MARKETING']),
    brandId: z.string().min(1, 'Selecciona una marca').optional(),
  })
  .superRefine((value, context) => {
    if (value.role === 'MARKETING' && value.brandId === undefined) {
      context.addIssue({
        code: 'custom',
        path: ['brandId'],
        message: 'Un usuario MARKETING debe tener una marca.',
      });
    }
  });

export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(1, 'Nombre requerido').max(100),
    role: z.enum(['ADMIN', 'MARKETING']),
    brandId: z.string().optional(),
    password: z
      .string()
      .max(128)
      .refine(
        (value) => value === '' || value.length >= 8,
        'La nueva contraseña debe tener al menos 8 caracteres',
      ),
  })
  .superRefine((value, context) => {
    if (
      value.role === 'MARKETING' &&
      (value.brandId === undefined || value.brandId === '')
    ) {
      context.addIssue({
        code: 'custom',
        path: ['brandId'],
        message: 'Un usuario MARKETING debe tener una marca.',
      });
    }
  });

export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export interface UserFormValues {
  readonly name: string;
  readonly email: string;
  readonly password: string;
  readonly role: UserRole;
  readonly brandId: string;
}

export type UserRole = 'ADMIN' | 'MARKETING';

/** Filtros del listado de usuarios sincronizados en la URL (`?status=` / `?role=`). */
export const userStatusFilterSchema = z.enum(['ACTIVE', 'INACTIVE']);
export type UserStatusFilter = 'ALL' | z.infer<typeof userStatusFilterSchema>;
export const userRoleFilterSchema = z.enum(['ADMIN', 'MARKETING']);
export type UserRoleFilter = 'ALL' | UserRole;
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
