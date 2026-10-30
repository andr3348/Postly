import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  LinkedInOAuthError,
  type LinkedInOAuthErrorCode,
} from '../../../shared/errors.js';
import {
  LINKEDIN_OAUTH_CLIENT,
  type LinkedInOAuthClient,
} from '../domain/ports/linkedin-oauth-client.port.js';
import {
  LINKEDIN_OAUTH_SESSIONS_REPOSITORY,
  type LinkedInOAuthSessionsRepository,
} from '../domain/ports/linkedin-oauth-sessions.repository.js';
import type { LinkedInOAuthSession } from '../domain/linkedin-oauth.entity.js';
import { assertLinkedInOrganizationScopes } from './linkedin-oauth-scopes.js';
import { hashLinkedInOAuthState } from './linkedin-oauth-state.js';

const ACCOUNTS_PATH = '/dashboard/accounts';

export interface LinkedInOAuthCallbackInput {
  readonly code?: string;
  readonly state?: string;
  readonly error?: string;
  readonly errorDescription?: string;
}

export interface LinkedInOAuthCallbackResult {
  /** URL absoluta del dashboard; el controller responde 302. */
  readonly redirectUrl: string;
}

/**
 * Callback público de LinkedIn (sin JWT: el navegador vuelve de linkedin.com).
 * Nunca lanza al usuario: traduce cualquier fallo a un redirect al dashboard
 * con una sesión (que la UI consulta) o un `linkedin_error` genérico.
 */
@Injectable()
export class HandleLinkedInOAuthCallbackUseCase {
  private readonly logger = new Logger(HandleLinkedInOAuthCallbackUseCase.name);

  constructor(
    @Inject(LINKEDIN_OAUTH_SESSIONS_REPOSITORY)
    private readonly sessions: LinkedInOAuthSessionsRepository,
    @Inject(LINKEDIN_OAUTH_CLIENT) private readonly client: LinkedInOAuthClient,
  ) {}

  async execute(
    input: LinkedInOAuthCallbackInput,
  ): Promise<LinkedInOAuthCallbackResult> {
    const state = input.state;
    if (state === undefined || state === '') {
      return this.genericErrorRedirect('invalid_state');
    }

    const session = await this.sessions.findByStateHash(
      hashLinkedInOAuthState(state),
    );
    if (session === null || session.status !== 'PENDING') {
      return this.genericErrorRedirect('expired');
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      await this.sessions.markFailed(
        session.id,
        'LINKEDIN_OAUTH_EXPIRED',
        'La conexión con LinkedIn expiró. Inténtalo de nuevo.',
      );
      return this.sessionRedirect(session);
    }

    // LinkedIn devolvió un error antes del intercambio (cancelación, scope no
    // aprobado, caída del proveedor). No todos significan que el usuario
    // canceló: distinguirlos evita mensajes engañosos.
    if (input.error !== undefined && input.error !== '') {
      const failure = mapAuthorizationError(input.error);
      this.logger.warn(
        `LinkedIn OAuth rechazó la autorización: ${input.error}` +
          (input.errorDescription !== undefined && input.errorDescription !== ''
            ? ` (${input.errorDescription.slice(0, 300)})`
            : ''),
      );
      await this.sessions.markFailed(session.id, failure.code, failure.message);
      return this.sessionRedirect(session);
    }

    const consumed = await this.sessions.consumeState(session.id, new Date());
    if (!consumed) {
      return this.genericErrorRedirect('expired');
    }

    if (input.code === undefined || input.code === '') {
      await this.sessions.markFailed(
        session.id,
        'LINKEDIN_OAUTH_EXCHANGE_FAILED',
        'LinkedIn no devolvió el código de autorización. Inténtalo de nuevo.',
      );
      return this.sessionRedirect(session);
    }

    try {
      const tokens = await this.client.exchangeCodeForToken(input.code);
      assertLinkedInOrganizationScopes(tokens.scope);
      const organizations = await this.client.listAdministeredOrganizations(
        tokens.accessToken,
      );
      await this.sessions.markReady(session.id, tokens, organizations);
      return this.sessionRedirect(session);
    } catch (error: unknown) {
      const linkedInError = error instanceof LinkedInOAuthError ? error : null;
      await this.sessions.markFailed(
        session.id,
        linkedInError?.code ?? 'LINKEDIN_API_ERROR',
        linkedInError?.message ?? 'No se pudo completar la conexión con LinkedIn.',
      );
      return this.sessionRedirect(session);
    }
  }

  private sessionRedirect(session: LinkedInOAuthSession): LinkedInOAuthCallbackResult {
    const params = new URLSearchParams({
      linkedin_session: session.id,
      linkedin_brand: session.brandId,
    });
    return {
      redirectUrl: this.client.buildFrontendUrl(
        `${ACCOUNTS_PATH}?${params.toString()}`,
      ),
    };
  }

  private genericErrorRedirect(
    reason: 'invalid_state' | 'expired',
  ): LinkedInOAuthCallbackResult {
    const params = new URLSearchParams({ linkedin_error: reason });
    return {
      redirectUrl: this.client.buildFrontendUrl(
        `${ACCOUNTS_PATH}?${params.toString()}`,
      ),
    };
  }
}

interface AuthorizationFailure {
  readonly code: LinkedInOAuthErrorCode;
  readonly message: string;
}

/**
 * Traduce los códigos de error del diálogo de LinkedIn. El más común en apps
 * sin Community Management API es `unauthorized_scope_error`: los scopes
 * `w_organization_social`/`rw_organization_admin` no están habilitados.
 */
function mapAuthorizationError(error: string): AuthorizationFailure {
  const normalized = error.trim().toLowerCase();
  if (
    normalized === 'user_cancelled_login' ||
    normalized === 'user_cancelled_authorize' ||
    normalized === 'access_denied'
  ) {
    return {
      code: 'LINKEDIN_OAUTH_DENIED',
      message: 'Cancelaste la conexión con LinkedIn. Puedes intentarlo de nuevo.',
    };
  }
  if (
    normalized === 'invalid_scope' ||
    normalized === 'unauthorized_scope_error' ||
    normalized === 'scope_not_authorized'
  ) {
    return {
      code: 'LINKEDIN_SCOPE_MISSING',
      message:
        'LinkedIn rechazó los permisos de administración de páginas. La app debe tener aprobada Community Management API (w_organization_social y rw_organization_admin). Solicítala en el Developer Portal y vuelve a intentarlo.',
    };
  }
  if (
    normalized === 'temporarily_unavailable' ||
    normalized === 'server_error'
  ) {
    return {
      code: 'LINKEDIN_API_ERROR',
      message:
        'LinkedIn no está disponible en este momento. Espera unos minutos y vuelve a intentarlo.',
    };
  }
  return {
    code: 'LINKEDIN_OAUTH_EXCHANGE_FAILED',
    message: `LinkedIn rechazó la autorización (${error}). Vuelve a intentarlo o revisa la configuración de la app.`,
  };
}
