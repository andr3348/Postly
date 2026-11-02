import { z } from 'zod';

/** Espeja `create-user.schema.ts` del backend (que siempre revalida). */
export const createUserSchema = z.object({
  name: z.string().trim().min(1, 'Nombre requerido').max(100),
  email: z.email('Correo inválido').max(254),
  password: z.string().min(8, 'Mínimo 8 caracteres').max(128),
  role: z.enum(['ADMIN', 'MARKETING']),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

export interface ManagedUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: 'ADMIN' | 'MARKETING';
  readonly createdAt: string;
}
