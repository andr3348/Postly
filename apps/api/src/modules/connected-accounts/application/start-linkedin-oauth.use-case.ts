import { randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  BRANDS_REPOSITORY,
  type BrandsRepository,
} from '../../brand/domain/ports/brands.repository.js';
import { BrandNotFoundError } from '../../../shared/errors.js';
import {
  LINKEDIN_OAUTH_CLIENT,
  type LinkedInOAuthClient,
} from '../domain/ports/linkedin-oauth-client.port.js';
import {
  LINKEDIN_OAUTH_SESSIONS_REPOSITORY,
  type LinkedInOAuthSessionsRepository,
} from '../domain/ports/linkedin-oauth-sessions.repository.js';
import { hashLinkedInOAuthState } from './linkedin-oauth-state.js';

const SESSION_TTL_MS = 10 * 60 * 1000;

export interface StartLinkedInOAuthInput {
  readonly brandId: string;
  readonly userId: string;
}

export interface StartLinkedInOAuthResult {
  readonly authorizationUrl: string;
}

/**
 * Primer paso del OAuth: valida la marca, invalida sesiones previas del mismo
 * usuario/marca, guarda el hash del state (10 minutos) y devuelve la URL del
 * diálogo de LinkedIn.
 */
@Injectable()
export class StartLinkedInOAuthUseCase {
  constructor(
    @Inject(BRANDS_REPOSITORY) private readonly brands: BrandsRepository,
    @Inject(LINKEDIN_OAUTH_SESSIONS_REPOSITORY)
    private readonly sessions: LinkedInOAuthSessionsRepository,
    @Inject(LINKEDIN_OAUTH_CLIENT) private readonly client: LinkedInOAuthClient,
  ) {}

  async execute(input: StartLinkedInOAuthInput): Promise<StartLinkedInOAuthResult> {
    const brand = await this.brands.findById(input.brandId);
    if (brand === null) {
      throw new BrandNotFoundError(input.brandId);
    }

    // Falla temprano si falta configuración, antes de crear una sesión huérfana.
    const state = randomBytes(32).toString('base64url');
    const authorizationUrl = this.client.buildAuthorizationUrl(state);

    const now = new Date();
    await this.sessions.deleteExpired(now);
    await this.sessions.invalidateActiveSessions(input.brandId, input.userId);
    await this.sessions.createSession({
      brandId: input.brandId,
      userId: input.userId,
      stateHash: hashLinkedInOAuthState(state),
      expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
    });

    return { authorizationUrl };
  }
}
