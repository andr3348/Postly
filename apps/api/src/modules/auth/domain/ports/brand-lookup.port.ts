/**
 * Puerto mínimo para validar que una marca existe antes de asignarla a un
 * usuario. Evita que AuthModule dependa de BrandModule (que ya importa Auth
 * para reutilizar AdminGuard).
 */
export interface BrandLookup {
  exists(id: string): Promise<boolean>;
}

export const BRAND_LOOKUP: unique symbol = Symbol('BrandLookup');
