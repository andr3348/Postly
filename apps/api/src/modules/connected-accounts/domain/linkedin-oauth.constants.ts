/**
 * Constantes compartidas del OAuth de LinkedIn.
 *
 * Los scopes son los mínimos para listar páginas y publicar como organización.
 * Los roles son los que LinkedIn acepta para `w_organization_social`.
 */
export const LINKEDIN_DEFAULT_API_VERSION = '202610';

export const LINKEDIN_ORGANIZATION_SCOPES = [
  'w_organization_social',
  'rw_organization_admin',
] as const;

export const LINKEDIN_PUBLISHING_ROLES = [
  'ADMINISTRATOR',
  'CONTENT_ADMINISTRATOR',
  'DIRECT_SPONSORED_CONTENT_POSTER',
] as const;

export type LinkedInPublishingRole = (typeof LINKEDIN_PUBLISHING_ROLES)[number];

export function isLinkedInPublishingRole(
  value: unknown,
): value is LinkedInPublishingRole {
  return (
    typeof value === 'string' &&
    (LINKEDIN_PUBLISHING_ROLES as readonly string[]).includes(value)
  );
}

/** Acepta un ID numérico o un URN de organización y devuelve el URN. */
export function toLinkedInOrganizationUrn(value: string): string | null {
  const trimmed = value.trim();
  if (/^urn:li:organization:\d+$/.test(trimmed)) {
    return trimmed;
  }
  if (/^\d+$/.test(trimmed)) {
    return `urn:li:organization:${trimmed}`;
  }
  return null;
}

/** ID numérico de una organización a partir de un ID o URN. */
export function toLinkedInOrganizationId(value: string): string | null {
  const urn = toLinkedInOrganizationUrn(value);
  if (urn === null) {
    return null;
  }
  return urn.split(':').at(-1) ?? null;
}
