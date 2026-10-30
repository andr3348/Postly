import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import {
  LINKEDIN_DEFAULT_API_VERSION,
  LINKEDIN_ORGANIZATION_SCOPES,
} from '../domain/linkedin-oauth.constants.js';

/**
 * Configuración del OAuth de LinkedIn.
 *
 * Faltante aquí no rompe el arranque: `resolveLinkedInOAuthOptions` devuelve
 * `null` y los endpoints responden 503 `LINKEDIN_OAUTH_NOT_CONFIGURED`. Así el
 * resto del API sigue usable sin app de LinkedIn configurada.
 */
const linkedInOAuthOptionsSchema = z.object({
  clientId: z.string().min(1),
  clientSecret: z.string().min(1),
  redirectUri: z.url(),
  webAppUrl: z.url(),
  apiVersion: z.string().regex(/^\d{6}$/),
  scopes: z.array(z.string().min(1)).min(1),
});

export type LinkedInOAuthOptions = z.infer<typeof linkedInOAuthOptionsSchema>;

export const LINKEDIN_OAUTH_OPTIONS: unique symbol = Symbol('LinkedInOAuthOptions');

/**
 * `w_organization_social` permite publicar como la página y
 * `rw_organization_admin` listar/verificar las páginas que administra el
 * miembro. Se pueden ampliar por entorno sin tocar código.
 */
const DEFAULT_SCOPES = LINKEDIN_ORGANIZATION_SCOPES;

export function resolveLinkedInOAuthOptions(
  config: ConfigService,
): LinkedInOAuthOptions | null {
  const clientId = config.get<string>('LINKEDIN_CLIENT_ID');
  const clientSecret = config.get<string>('LINKEDIN_CLIENT_SECRET');
  const redirectUri = config.get<string>('LINKEDIN_OAUTH_REDIRECT_URI');
  const webAppUrl = config.get<string>('WEB_APP_URL');
  if (
    clientId === undefined ||
    clientId === '' ||
    clientSecret === undefined ||
    clientSecret === '' ||
    redirectUri === undefined ||
    redirectUri === '' ||
    webAppUrl === undefined ||
    webAppUrl === ''
  ) {
    return null;
  }

  const rawScopes = config.get<string>('LINKEDIN_OAUTH_SCOPES');
  const scopes =
    rawScopes === undefined || rawScopes.trim() === ''
      ? [...DEFAULT_SCOPES]
      : rawScopes
          .split(',')
          .map((scope) => scope.trim())
          .filter((scope) => scope !== '');

  return linkedInOAuthOptionsSchema.parse({
    clientId,
    clientSecret,
    redirectUri,
    webAppUrl: webAppUrl.replace(/\/+$/, ''),
    apiVersion: config.get<string>('LINKEDIN_API_VERSION') ?? LINKEDIN_DEFAULT_API_VERSION,
    scopes: scopes.length > 0 ? scopes : [...DEFAULT_SCOPES],
  });
}
