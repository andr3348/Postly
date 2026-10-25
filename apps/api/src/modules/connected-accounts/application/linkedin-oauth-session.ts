import { LinkedInOAuthError } from '../../../shared/errors.js';
import type { LinkedInOAuthSession } from '../domain/linkedin-oauth.entity.js';

/**
 * Valida que la sesión exista y pertenezca a la marca y al usuario que inició
 * el flujo (el callback es público; este chequeo evita que otra sesión la use).
 */
export function assertLinkedInSessionOwnership(
  session: LinkedInOAuthSession | null,
  brandId: string,
  userId: string,
): LinkedInOAuthSession {
  if (session === null || session.brandId !== brandId || session.userId !== userId) {
    throw new LinkedInOAuthError(
      'LINKEDIN_OAUTH_SESSION_NOT_FOUND',
      'La sesión de conexión no existe o ya no está disponible.',
      404,
    );
  }
  return session;
}
