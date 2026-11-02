import { ForbiddenError } from './errors.js';
import type { AuthenticatedUser } from './decorators.js';

/**
 * Un ADMIN sin marca es el bootstrap global. Cualquier otro usuario solo
 * puede operar sobre la marca que tiene asignada.
 */
export function canAccessBrand(
  user: AuthenticatedUser,
  brandId: string,
): boolean {
  return user.brandId === null || user.brandId === brandId;
}

export function assertBrandAccess(
  user: AuthenticatedUser,
  brandId: string,
): void {
  if (!canAccessBrand(user, brandId)) {
    throw new ForbiddenError('No tienes acceso a esta marca.');
  }
}

/** Marca forzada para consultas cuando el usuario está scoped. */
export function forcedBrandId(user: AuthenticatedUser): string | null {
  return user.brandId;
}
