import { LinkedInOAuthError } from '../../../shared/errors.js';
import { LINKEDIN_ORGANIZATION_SCOPES } from '../domain/linkedin-oauth.constants.js';

/**
 * LinkedIn rechaza toda la autorización si se pide un scope no aprobado, pero
 * también puede conceder menos scopes de los solicitados. Este guard detecta
 * el segundo caso antes de llamar a `organizationAcls`, para que la UI reciba
 * un error claro en lugar de un 403 genérico.
 *
 * Si LinkedIn no devuelve `scope`, no se puede validar aquí: se deja pasar y
 * la llamada a ACL será la que determine el permiso real.
 */
export function assertLinkedInOrganizationScopes(scope: string | null): void {
  if (scope === null || scope.trim() === '') {
    return;
  }

  const granted = new Set(scope.split(/[\s,]+/).filter((entry) => entry !== ''));
  const missing = LINKEDIN_ORGANIZATION_SCOPES.filter(
    (required) => !granted.has(required),
  );
  if (missing.length === 0) {
    return;
  }

  throw new LinkedInOAuthError(
    'LINKEDIN_SCOPE_MISSING',
    `LinkedIn no concedió los permisos de organización: ${missing.join(', ')}. La app debe tener aprobada Community Management API y solicitar w_organization_social y rw_organization_admin.`,
    403,
  );
}
