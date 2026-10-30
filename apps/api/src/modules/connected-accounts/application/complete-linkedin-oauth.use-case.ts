import { Inject, Injectable } from '@nestjs/common';
import {
  BRANDS_REPOSITORY,
  type BrandsRepository,
} from '../../brand/domain/ports/brands.repository.js';
import { BrandNotFoundError, LinkedInOAuthError } from '../../../shared/errors.js';
import {
  CONNECTED_ACCOUNTS_REPOSITORY,
  type ConnectedAccountsRepository,
} from '../domain/ports/connected-accounts.repository.js';
import {
  LINKEDIN_OAUTH_CLIENT,
  type LinkedInOAuthClient,
} from '../domain/ports/linkedin-oauth-client.port.js';
import {
  LINKEDIN_OAUTH_SESSIONS_REPOSITORY,
  type LinkedInOAuthSessionsRepository,
} from '../domain/ports/linkedin-oauth-sessions.repository.js';
import type { ConnectedAccount } from '../domain/connected-account.entity.js';
import { assertLinkedInSessionOwnership } from './linkedin-oauth-session.js';

export interface CompleteLinkedInOAuthInput {
  readonly brandId: string;
  readonly userId: string;
  readonly sessionId: string;
  readonly organizationId: string;
}

export interface CompleteLinkedInOAuthResult {
  readonly account: ConnectedAccount;
}

/**
 * Último paso: el usuario elige una organización del payload temporal y se
 * persiste como cuenta LINKEDIN con `authType: LINKEDIN_OAUTH`.
 *
 * Se revalida la administración actual de la página: la sesión pudo emitirse
 * minutos antes y el rol en LinkedIn pudo cambiar.
 */
@Injectable()
export class CompleteLinkedInOAuthUseCase {
  constructor(
    @Inject(BRANDS_REPOSITORY) private readonly brands: BrandsRepository,
    @Inject(CONNECTED_ACCOUNTS_REPOSITORY)
    private readonly accounts: ConnectedAccountsRepository,
    @Inject(LINKEDIN_OAUTH_SESSIONS_REPOSITORY)
    private readonly sessions: LinkedInOAuthSessionsRepository,
    @Inject(LINKEDIN_OAUTH_CLIENT) private readonly client: LinkedInOAuthClient,
  ) {}

  async execute(
    input: CompleteLinkedInOAuthInput,
  ): Promise<CompleteLinkedInOAuthResult> {
    const brand = await this.brands.findById(input.brandId);
    if (brand === null) {
      throw new BrandNotFoundError(input.brandId);
    }

    const session = assertLinkedInSessionOwnership(
      await this.sessions.getSession(input.sessionId),
      input.brandId,
      input.userId,
    );
    if (session.status !== 'READY' || session.tokens === null) {
      throw new LinkedInOAuthError(
        'LINKEDIN_OAUTH_INVALID_STATE',
        session.errorMessage ??
          'La sesión de conexión no está lista. Vuelve a intentarlo.',
      );
    }
    if (session.expiresAt.getTime() <= Date.now()) {
      throw new LinkedInOAuthError(
        'LINKEDIN_OAUTH_EXPIRED',
        'La conexión con LinkedIn expiró. Inténtalo de nuevo.',
      );
    }

    const organization = (session.organizations ?? []).find(
      (entry) => entry.id === input.organizationId,
    );
    if (organization === undefined) {
      throw new LinkedInOAuthError(
        'LINKEDIN_ORGANIZATION_NOT_FOUND',
        'La página elegida ya no está disponible. Vuelve a conectar LinkedIn.',
      );
    }

    try {
      await this.client.assertOrganizationAccess(
        session.tokens.accessToken,
        organization.id,
      );
    } catch (error: unknown) {
      if (
        error instanceof LinkedInOAuthError &&
        error.code === 'LINKEDIN_TOKEN_EXPIRED'
      ) {
        await this.sessions.markFailed(session.id, error.code, error.message);
      }
      throw error;
    }

    if (
      session.tokens.expiresAt !== null &&
      session.tokens.expiresAt.getTime() <= Date.now()
    ) {
      const message = 'El acceso de LinkedIn venció. Vuelve a conectar la cuenta.';
      await this.sessions.markFailed(session.id, 'LINKEDIN_TOKEN_EXPIRED', message);
      throw new LinkedInOAuthError('LINKEDIN_TOKEN_EXPIRED', message);
    }

    const account = await this.accounts.upsertAccount(input.brandId, {
      platform: 'LINKEDIN',
      accountName: organization.name,
      externalAccountId: organization.id,
      accessToken: session.tokens.accessToken,
      refreshToken: session.tokens.refreshToken,
      expiresAt: session.tokens.expiresAt,
      refreshTokenExpiresAt: session.tokens.refreshTokenExpiresAt,
      scope: session.tokens.scope,
      status: 'CONNECTED',
      authType: 'LINKEDIN_OAUTH',
      metaPageId: null,
    });
    await this.sessions.completeSession(session.id);

    return { account };
  }
}
