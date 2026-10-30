import { Inject, Injectable } from '@nestjs/common';
import { LinkedInOAuthError } from '../../../shared/errors.js';
import type {
  LinkedInOrganizationAsset,
  LinkedInTokenSet,
} from '../domain/linkedin-oauth.entity.js';
import type { LinkedInOAuthClient } from '../domain/ports/linkedin-oauth-client.port.js';
import { isLinkedInPublishingRole } from '../domain/linkedin-oauth.constants.js';
import {
  LINKEDIN_OAUTH_OPTIONS,
  type LinkedInOAuthOptions,
} from './linkedin-oauth.options.js';

const TIMEOUT_MS = 8000;
const AUTHORIZATION_URL = 'https://www.linkedin.com/oauth/v2/authorization';
const TOKEN_URL = 'https://www.linkedin.com/oauth/v2/accessToken';
const API_BASE_URL = 'https://api.linkedin.com';
const ACL_PAGE_SIZE = 100;
const ACL_MAX_PAGES = 10;
const ORGANIZATION_BATCH_SIZE = 50;

/**
 * Cliente del OAuth y de las APIs de LinkedIn (fetch nativo, sin SDK).
 * - Diálogo/token: `www.linkedin.com/oauth/v2`.
 * - Datos: `api.linkedin.com/rest` con `LinkedIn-Version` y Rest.li 2.0.0.
 * - El Client Secret solo se usa aquí.
 * - Los tokens nunca se registran ni salen en errores.
 */
@Injectable()
export class HttpLinkedInOAuthClient implements LinkedInOAuthClient {
  constructor(
    @Inject(LINKEDIN_OAUTH_OPTIONS)
    private readonly options: LinkedInOAuthOptions | null,
  ) {}

  buildAuthorizationUrl(state: string): string {
    const options = this.requireOptions();
    const url = new URL(AUTHORIZATION_URL);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('client_id', options.clientId);
    url.searchParams.set('redirect_uri', options.redirectUri);
    url.searchParams.set('state', state);
    url.searchParams.set('scope', options.scopes.join(' '));
    // LinkedIn documenta el scope separado por %20; URLSearchParams usa "+".
    return url.toString().replace(/\+/g, '%20');
  }

  buildFrontendUrl(path: string): string {
    const options = this.requireOptions();
    return new URL(path, options.webAppUrl).toString();
  }

  async exchangeCodeForToken(code: string): Promise<LinkedInTokenSet> {
    const options = this.requireOptions();
    return this.requestToken(
      {
        grant_type: 'authorization_code',
        code,
        redirect_uri: options.redirectUri,
        client_id: options.clientId,
        client_secret: options.clientSecret,
      },
      'LINKEDIN_OAUTH_EXCHANGE_FAILED',
    );
  }

  async refreshAccessToken(refreshToken: string): Promise<LinkedInTokenSet> {
    const options = this.requireOptions();
    return this.requestToken(
      {
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: options.clientId,
        client_secret: options.clientSecret,
      },
      'LINKEDIN_REFRESH_FAILED',
    );
  }

  async listAdministeredOrganizations(
    accessToken: string,
  ): Promise<LinkedInOrganizationAsset[]> {
    const ids = await this.fetchAdministeredOrganizationIds(accessToken);
    if (ids.length === 0) {
      throw new LinkedInOAuthError(
        'LINKEDIN_NO_ORGANIZATIONS',
        'La cuenta de LinkedIn no tiene rol de publicación (Administrador, Administrador de contenido o Publicador de contenido patrocinado) en ninguna página. Pide acceso a una página e inténtalo de nuevo.',
      );
    }

    const names = await this.fetchOrganizationNames(accessToken, ids);
    return ids.map((id) => ({
      id,
      name: names.get(id) ?? `Página de LinkedIn ${id}`,
      vanityName: null,
    }));
  }

  async assertOrganizationAccess(
    accessToken: string,
    organizationId: string,
  ): Promise<void> {
    const urn = `urn:li:organization:${organizationId}`;
    const body = await this.restGet(
      '/rest/organizationAcls',
      {
        q: 'organization',
        organization: urn,
        state: 'APPROVED',
      },
      accessToken,
    );

    const elements = Array.isArray(body['elements']) ? body['elements'] : [];
    const canPublish = elements.some((element) => {
      const record = readObject(element);
      return isLinkedInPublishingRole(readString(record, 'role'));
    });
    if (!canPublish) {
      throw new LinkedInOAuthError(
        'LINKEDIN_ORGANIZATION_NOT_ADMIN',
        'Ya no tienes rol de publicación en la página elegida. Vuelve a conectar LinkedIn y elige otra página.',
        403,
      );
    }
  }

  private async requestToken(
    params: Record<string, string>,
    failureCode: 'LINKEDIN_OAUTH_EXCHANGE_FAILED' | 'LINKEDIN_REFRESH_FAILED',
  ): Promise<LinkedInTokenSet> {
    const body = new URLSearchParams(params);
    let response: Response;
    try {
      response = await fetch(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new LinkedInOAuthError(
        'LINKEDIN_API_ERROR',
        'No se pudo contactar a LinkedIn. Revisa la conexión e inténtalo de nuevo.',
        502,
      );
    }

    const payload = (await response.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!response.ok) {
      const detail =
        readString(payload ?? {}, 'error_description') ??
        readString(payload ?? {}, 'error') ??
        `HTTP ${response.status}`;
      if (response.status === 400 || response.status === 401) {
        throw new LinkedInOAuthError(
          failureCode,
          failureCode === 'LINKEDIN_REFRESH_FAILED'
            ? 'LinkedIn rechazó la renovación del acceso. Vuelve a conectar la cuenta.'
            : `LinkedIn rechazó el código de autorización: ${detail}`,
        );
      }
      throw new LinkedInOAuthError(
        'LINKEDIN_API_ERROR',
        'LinkedIn no está disponible en este momento. Inténtalo de nuevo.',
        response.status === 429 ? 503 : 502,
      );
    }

    const accessToken = readString(payload ?? {}, 'access_token');
    if (accessToken === null) {
      throw new LinkedInOAuthError(
        failureCode,
        'LinkedIn no devolvió un token válido. Inténtalo de nuevo.',
      );
    }

    const expiresIn = readNumber(payload ?? {}, 'expires_in');
    const refreshTokenExpiresIn = readNumber(payload ?? {}, 'refresh_token_expires_in');
    const now = Date.now();
    return {
      accessToken,
      refreshToken: readString(payload ?? {}, 'refresh_token'),
      expiresAt: expiresIn === null ? null : new Date(now + expiresIn * 1000),
      refreshTokenExpiresAt:
        refreshTokenExpiresIn === null
          ? null
          : new Date(now + refreshTokenExpiresIn * 1000),
      scope: readString(payload ?? {}, 'scope'),
    };
  }

  private async fetchAdministeredOrganizationIds(
    accessToken: string,
  ): Promise<string[]> {
    const ids = new Set<string>();
    for (let page = 0; page < ACL_MAX_PAGES; page += 1) {
      const body = await this.restGet(
        '/rest/organizationAcls',
        {
          q: 'roleAssignee',
          state: 'APPROVED',
          count: String(ACL_PAGE_SIZE),
          start: String(page * ACL_PAGE_SIZE),
        },
        accessToken,
      );

      const elements = Array.isArray(body['elements']) ? body['elements'] : [];
      let added = 0;
      for (const element of elements) {
        const record = readObject(element);
        if (!isLinkedInPublishingRole(readString(record, 'role'))) {
          continue;
        }
        const id = readOrganizationId(
          readString(record, 'organizationTarget') ??
            readString(record, 'organization'),
        );
        if (id !== null && !ids.has(id)) {
          ids.add(id);
          added += 1;
        }
      }

      // LinkedIn puede ignorar `start` o devolver una página sin novedades:
      // cortar cuando no se agrega nada evita duplicados y bucles.
      if (added === 0) {
        break;
      }
    }
    return [...ids];
  }

  private async fetchOrganizationNames(
    accessToken: string,
    ids: readonly string[],
  ): Promise<Map<string, string>> {
    const names = new Map<string, string>();
    for (let index = 0; index < ids.length; index += ORGANIZATION_BATCH_SIZE) {
      const batch = ids.slice(index, index + ORGANIZATION_BATCH_SIZE);
      const list = batch.join(',');
      try {
        const body = await this.restGet(
          '/rest/organizations',
          { ids: `List(${list})` },
          accessToken,
        );
        this.collectOrganizationNames(body, names);
      } catch {
        // Si la app no tiene acceso al lookup admin, probar el endpoint
        // público de solo lectura para al menos mostrar nombres.
        try {
          const fallback = await this.restGet(
            '/rest/organizationsLookup',
            { ids: `List(${list})` },
            accessToken,
          );
          this.collectOrganizationNames(fallback, names);
        } catch {
          // Sin nombres: el llamador usa el ID como etiqueta visible.
        }
      }
    }
    return names;
  }

  private collectOrganizationNames(
    body: Record<string, unknown>,
    names: Map<string, string>,
  ): void {
    const results = readObject(body['results']);
    if (results === null) {
      return;
    }
    for (const [id, value] of Object.entries(results)) {
      const record = readObject(value);
      if (record === null) {
        continue;
      }
      const name =
        readString(record, 'localizedName') ??
        readLocalizedName(record['name']) ??
        readString(record, 'vanityName');
      if (name !== null) {
        names.set(id, name);
      }
    }
  }

  private async restGet(
    path: string,
    params: Readonly<Record<string, string>>,
    accessToken: string,
  ): Promise<Record<string, unknown>> {
    const options = this.requireOptions();
    const url = new URL(`${API_BASE_URL}${path}`);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }

    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'LinkedIn-Version': options.apiVersion,
          'X-Restli-Protocol-Version': '2.0.0',
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new LinkedInOAuthError(
        'LINKEDIN_API_ERROR',
        'No se pudo contactar a LinkedIn. Revisa la conexión e inténtalo de nuevo.',
        502,
      );
    }

    const body = (await response.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!response.ok) {
      const code = readString(body ?? {}, 'code');
      const detail = readString(body ?? {}, 'message') ?? `HTTP ${response.status}`;
      if (response.status === 401) {
        throw new LinkedInOAuthError(
          'LINKEDIN_TOKEN_EXPIRED',
          'La conexión con LinkedIn venció. Vuelve a conectar la cuenta.',
        );
      }
      if (response.status === 403) {
        throw new LinkedInOAuthError(
          'LINKEDIN_SCOPE_MISSING',
          'LinkedIn no autorizó la administración de páginas. Revisa que la app tenga Community Management API y vuelve a conectar.',
          403,
        );
      }
      if (code === 'INVALID_VERSION') {
        throw new LinkedInOAuthError(
          'LINKEDIN_API_VERSION_UNSUPPORTED',
          'La versión configurada de la API de LinkedIn no es válida. Revisa LINKEDIN_API_VERSION.',
          503,
        );
      }
      throw new LinkedInOAuthError(
        'LINKEDIN_API_ERROR',
        `LinkedIn rechazó la operación: ${detail}`,
        response.status === 429 ? 503 : 502,
      );
    }
    return body ?? {};
  }

  private requireOptions(): LinkedInOAuthOptions {
    if (this.options === null) {
      throw new LinkedInOAuthError(
        'LINKEDIN_OAUTH_NOT_CONFIGURED',
        'La conexión con LinkedIn no está configurada en el servidor. Revisa LINKEDIN_CLIENT_ID, LINKEDIN_CLIENT_SECRET, LINKEDIN_OAUTH_REDIRECT_URI y WEB_APP_URL.',
        503,
      );
    }
    return this.options;
  }
}

function readObject(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function readString(
  record: Record<string, unknown> | null,
  key: string,
): string | null {
  const value = record?.[key];
  return typeof value === 'string' && value !== '' ? value : null;
}

function readNumber(
  record: Record<string, unknown>,
  key: string,
): number | null {
  const value = record[key];
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function readOrganizationId(value: string | null): string | null {
  if (value === null) {
    return null;
  }
  const match = /urn:li:organization:(\d+)/.exec(value);
  return match?.[1] ?? null;
}

function readLocalizedName(value: unknown): string | null {
  const record = readObject(value);
  const localized = readObject(record?.['localized']);
  if (localized === null) {
    return null;
  }
  const preferred = readObject(record?.['preferredLocale']);
  const language = readString(preferred, 'language');
  const country = readString(preferred, 'country');
  if (language !== null && country !== null) {
    const exact = readString(localized, `${language}_${country}`);
    if (exact !== null) {
      return exact;
    }
  }
  for (const entry of Object.values(localized)) {
    if (typeof entry === 'string' && entry !== '') {
      return entry;
    }
  }
  return null;
}
