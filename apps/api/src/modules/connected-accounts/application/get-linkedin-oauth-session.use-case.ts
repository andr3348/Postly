import { Inject, Injectable } from '@nestjs/common';
import {
  BRANDS_REPOSITORY,
  type BrandsRepository,
} from '../../brand/domain/ports/brands.repository.js';
import { BrandNotFoundError, LinkedInOAuthError } from '../../../shared/errors.js';
import {
  LINKEDIN_OAUTH_SESSIONS_REPOSITORY,
  type LinkedInOAuthSessionsRepository,
} from '../domain/ports/linkedin-oauth-sessions.repository.js';
import type {
  LinkedInOAuthSessionStatus,
  LinkedInOrganizationAsset,
} from '../domain/linkedin-oauth.entity.js';
import { assertLinkedInSessionOwnership } from './linkedin-oauth-session.js';

export interface LinkedInOAuthSessionView {
  readonly id: string;
  readonly status: LinkedInOAuthSessionStatus;
  readonly errorCode: string | null;
  readonly errorMessage: string | null;
  readonly organizations: readonly LinkedInOrganizationAsset[];
}

export interface GetLinkedInOAuthSessionInput {
  readonly brandId: string;
  readonly userId: string;
  readonly sessionId: string;
}

/**
 * Consulta de la sesión para el dashboard. Devuelve organizaciones sin tokens:
 * el token solo vive cifrado en la base y en memoria del backend.
 */
@Injectable()
export class GetLinkedInOAuthSessionUseCase {
  constructor(
    @Inject(BRANDS_REPOSITORY) private readonly brands: BrandsRepository,
    @Inject(LINKEDIN_OAUTH_SESSIONS_REPOSITORY)
    private readonly sessions: LinkedInOAuthSessionsRepository,
  ) {}

  async execute(input: GetLinkedInOAuthSessionInput): Promise<LinkedInOAuthSessionView> {
    const brand = await this.brands.findById(input.brandId);
    if (brand === null) {
      throw new BrandNotFoundError(input.brandId);
    }

    const session = assertLinkedInSessionOwnership(
      await this.sessions.getSession(input.sessionId),
      input.brandId,
      input.userId,
    );

    if (session.status !== 'COMPLETED' && session.expiresAt.getTime() <= Date.now()) {
      throw new LinkedInOAuthError(
        'LINKEDIN_OAUTH_EXPIRED',
        'La conexión con LinkedIn expiró. Inténtalo de nuevo.',
      );
    }

    return {
      id: session.id,
      status: session.status,
      errorCode: session.errorCode,
      errorMessage: session.errorMessage,
      organizations: session.organizations ?? [],
    };
  }
}
