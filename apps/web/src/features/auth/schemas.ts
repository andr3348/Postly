import { z } from 'zod';

/**
 * Schemas cliente de auth. Espejan los límites del backend
 * (`apps/api/.../presentation/schemas/`): validación temprana con los
 * mismos mensajes en español, sin duplicar la fuente de verdad
 * (el backend siempre revalida).
 */
export const loginSchema = z.object({
  email: z.email('Correo inválido').max(254),
  password: z.string().min(1, 'Contraseña requerida').max(128),
  // Cookie persistente (7 días) vs cookie de sesión (muere al cerrar el navegador).
  rememberMe: z.boolean().default(false),
});

export type LoginInput = z.infer<typeof loginSchema>;

export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly role: 'ADMIN' | 'MARKETING';
  /** Marca asignada; ausente/null en sesiones antiguas y ADMIN global. */
  readonly brandId?: string | null;
}
