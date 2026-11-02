import { z } from 'zod';

/**
 * Validación de entrada para que un ADMIN cree una cuenta.
 * El rol es obligatorio a propósito: el alta pública ya no existe.
 */
export const createUserSchema = z.object({
  email: z.email().max(254),
  name: z.string().trim().min(1).max(100),
  password: z.string().min(8).max(128),
  role: z.enum(['ADMIN', 'MARKETING']),
  /** Una cuenta nueva siempre pertenece a una marca existente. */
  brandId: z.string().min(1).max(100),
});

export type CreateUserDto = z.infer<typeof createUserSchema>;
