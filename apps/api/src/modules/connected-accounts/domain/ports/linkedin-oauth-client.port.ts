import type {
  LinkedInOrganizationAsset,
  LinkedInTokenSet,
} from '../linkedin-oauth.entity.js';

export const LINKEDIN_OAUTH_CLIENT: unique symbol = Symbol('LINKEDIN_OAUTH_CLIENT');

/**
 * Puerta al OAuth y a las APIs de LinkedIn. Aísla URLs, versión de API y
 * secretos; los casos de uso nunca ven `fetch` ni el Client Secret.
 */
export interface LinkedInOAuthClient {
  /** URL del diálogo de autorización para el `state` dado. */
  buildAuthorizationUrl(state: string): string;
  /** URL absoluta del dashboard para volver tras el callback. */
  buildFrontendUrl(path: string): string;
  /** `code` → tokens de miembro (el refresh token es opcional). */
  exchangeCodeForToken(code: string): Promise<LinkedInTokenSet>;
  /** Refresh token → nuevo access token (solo si la app lo soporta). */
  refreshAccessToken(refreshToken: string): Promise<LinkedInTokenSet>;
  /** Organizaciones donde el miembro es ADMINISTRATOR (con nombre visible). */
  listAdministeredOrganizations(
    accessToken: string,
  ): Promise<LinkedInOrganizationAsset[]>;
  /** Lanza si el token no es válido o el miembro ya no administra la página. */
  assertOrganizationAccess(accessToken: string, organizationId: string): Promise<void>;
}
