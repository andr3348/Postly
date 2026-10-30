/**
 * Tipos puros del OAuth de LinkedIn (authorization code).
 *
 * `LinkedInTokenSet` transporta el access token del miembro y, si la app está
 * aprobada para programmatic refresh, el refresh token. Solo vive en memoria
 * del backend y en el payload cifrado de `LinkedInOAuthSession` (TTL 10 min).
 * La UI recibe organizaciones sin tokens.
 */
export type LinkedInOAuthSessionStatus = 'PENDING' | 'READY' | 'FAILED' | 'COMPLETED';

export interface LinkedInOrganizationAsset {
  readonly id: string;
  readonly name: string;
  readonly vanityName: string | null;
}

export interface LinkedInTokenSet {
  readonly accessToken: string;
  readonly refreshToken: string | null;
  readonly expiresAt: Date | null;
  readonly refreshTokenExpiresAt: Date | null;
  readonly scope: string | null;
}

export interface LinkedInOAuthSession {
  readonly id: string;
  readonly brandId: string;
  readonly userId: string;
  readonly status: LinkedInOAuthSessionStatus;
  /** `null` hasta que el callback obtiene las organizaciones (o si falló). */
  readonly organizations: readonly LinkedInOrganizationAsset[] | null;
  /** Token de miembro; nunca se expone en la vista pública de la sesión. */
  readonly tokens: LinkedInTokenSet | null;
  readonly errorCode: string | null;
  readonly errorMessage: string | null;
  readonly expiresAt: Date;
  readonly createdAt: Date;
  readonly completedAt: Date | null;
}
