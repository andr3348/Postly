import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InvalidAccountCredentialsError } from '../../../shared/errors.js';
import type {
  AccountVerifier,
  VerifiedAccountInfo,
  VerifyAccountInput,
} from '../domain/ports/account-verifier.port.js';
import {
  isLinkedInPublishingRole,
  LINKEDIN_DEFAULT_API_VERSION,
  toLinkedInOrganizationId,
  toLinkedInOrganizationUrn,
} from '../domain/linkedin-oauth.constants.js';

const GRAPH_VERSION = 'v25.0';
const TIMEOUT_MS = 8000;

/**
 * Verifica tokens contra las APIs oficiales (solo lectura, sin publicar).
 * - Meta (Facebook/Instagram): mismo Page access token, IDs distintos.
 *   FB usa el Page ID, IG usa el IG Professional ID vinculado a esa Page.
 * - LinkedIn: valida que el token tenga un rol de publicación en la página
 *   indicada (Administrador, Administrador de contenido o Publicador de
 *   contenido patrocinado).
 * - TikTok: valida contra `/v2/user/info/`.
 */
@Injectable()
export class HttpAccountVerifier implements AccountVerifier {
  constructor(private readonly configService: ConfigService) {}

  async verify(input: VerifyAccountInput): Promise<VerifiedAccountInfo> {
    switch (input.platform) {
      case 'FACEBOOK':
        return this.verifyMeta(input, 'name');
      case 'INSTAGRAM':
        return this.verifyMeta(input, 'username');
      case 'LINKEDIN':
        return this.verifyLinkedIn(input);
      case 'TIKTOK':
        return this.verifyTikTok(input);
    }
  }

  private async verifyMeta(
    input: VerifyAccountInput,
    nameField: 'name' | 'username',
  ): Promise<VerifiedAccountInfo> {
    const url =
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(input.externalAccountId)}` +
      `?fields=id,${nameField}&access_token=${encodeURIComponent(input.accessToken)}`;
    let response: Response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch {
      throw new InvalidAccountCredentialsError(input.platform, 'Provider unreachable or timed out');
    }
    if (!response.ok) {
      throw new InvalidAccountCredentialsError(input.platform, await readMetaError(response));
    }
    const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    const displayName = typeof body?.[nameField] === 'string' ? (body[nameField] as string) : null;
    return { displayName };
  }

  private async verifyLinkedIn(input: VerifyAccountInput): Promise<VerifiedAccountInfo> {
    const organizationUrn = toLinkedInOrganizationUrn(input.externalAccountId);
    const organizationId = toLinkedInOrganizationId(input.externalAccountId);
    if (organizationUrn === null || organizationId === null) {
      throw new InvalidAccountCredentialsError(
        input.platform,
        'Indica el ID numérico de la página de empresa o su URN (urn:li:organization:...).',
      );
    }

    const url = new URL('https://api.linkedin.com/rest/organizationAcls');
    url.searchParams.set('q', 'organization');
    url.searchParams.set('organization', organizationUrn);
    url.searchParams.set('state', 'APPROVED');

    let response: Response;
    try {
      response = await fetch(url, {
        headers: this.linkedInHeaders(input.accessToken),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new InvalidAccountCredentialsError(input.platform, 'Provider unreachable or timed out');
    }

    const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    if (!response.ok) {
      const detail =
        response.status === 401
          ? 'Token inválido o vencido'
          : response.status === 403
            ? 'El token no tiene scopes de organización o no administra la página'
            : `HTTP ${response.status}`;
      throw new InvalidAccountCredentialsError(input.platform, detail);
    }

    const elements = Array.isArray(body?.['elements']) ? body['elements'] : [];
    const canPublish = elements.some((element) => {
      const record = readObject(element);
      return isLinkedInPublishingRole(readString(record, 'role'));
    });
    if (!canPublish) {
      throw new InvalidAccountCredentialsError(
        input.platform,
        'El token no tiene rol de publicación en la página indicada',
      );
    }

    return {
      displayName: await this.fetchLinkedInOrganizationName(
        input.accessToken,
        organizationId,
      ),
    };
  }

  private linkedInHeaders(accessToken: string): Record<string, string> {
    return {
      Authorization: `Bearer ${accessToken}`,
      'LinkedIn-Version':
        this.configService.get<string>('LINKEDIN_API_VERSION') ??
        LINKEDIN_DEFAULT_API_VERSION,
      'X-Restli-Protocol-Version': '2.0.0',
      'Content-Type': 'application/json',
    };
  }

  private async fetchLinkedInOrganizationName(
    accessToken: string,
    organizationId: string,
  ): Promise<string | null> {
    const url = new URL(
      `https://api.linkedin.com/rest/organizations/${encodeURIComponent(organizationId)}`,
    );
    try {
      const response = await fetch(url, {
        headers: this.linkedInHeaders(accessToken),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) {
        return null;
      }
      const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
      return (
        readString(body, 'localizedName') ??
        readLocalizedName(body?.['name']) ??
        readString(body, 'vanityName')
      );
    } catch {
      return null;
    }
  }

  private async verifyTikTok(input: VerifyAccountInput): Promise<VerifiedAccountInfo> {
    let response: Response;
    try {
      response = await fetch(
        'https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name',
        {
          headers: { Authorization: `Bearer ${input.accessToken}` },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        },
      );
    } catch {
      throw new InvalidAccountCredentialsError(input.platform, 'Provider unreachable or timed out');
    }
    const body = (await response.json().catch(() => null)) as {
      data?: { user?: { display_name?: unknown } };
      error?: { code?: unknown; message?: unknown };
    } | null;
    if (!response.ok || body?.error?.code !== 'ok') {
      const detail =
        typeof body?.error?.message === 'string' ? body.error.message : `HTTP ${response.status}`;
      throw new InvalidAccountCredentialsError(input.platform, detail);
    }
    const displayName =
      typeof body?.data?.user?.display_name === 'string'
        ? (body.data.user.display_name as string)
        : null;
    return { displayName };
  }
}

async function readMetaError(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as {
    error?: { message?: unknown; code?: unknown };
  } | null;
  const message = body?.error?.message;
  return typeof message === 'string' && message !== '' ? message : `HTTP ${response.status}`;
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
