import type {
  LinkedInOAuthSession,
  LinkedInOrganizationAsset,
  LinkedInTokenSet,
} from '../linkedin-oauth.entity.js';

export const LINKEDIN_OAUTH_SESSIONS_REPOSITORY: unique symbol = Symbol(
  'LINKEDIN_OAUTH_SESSIONS_REPOSITORY',
);

export interface CreateLinkedInOAuthSessionInput {
  readonly brandId: string;
  readonly userId: string;
  /** SHA-256 hex del `state`; el valor en claro jamás toca la base. */
  readonly stateHash: string;
  readonly expiresAt: Date;
}

/**
 * Persistencia de sesiones temporales del OAuth de LinkedIn.
 * El payload (tokens + organizaciones) viaja cifrado con `ENCRYPTION_KEY` y
 * se borra al completar o fallar.
 */
export interface LinkedInOAuthSessionsRepository {
  createSession(input: CreateLinkedInOAuthSessionInput): Promise<LinkedInOAuthSession>;
  findByStateHash(stateHash: string): Promise<LinkedInOAuthSession | null>;
  getSession(id: string): Promise<LinkedInOAuthSession | null>;
  /** Consumo atómico y de un solo uso del `state` (marca `stateConsumedAt`). */
  consumeState(id: string, now: Date): Promise<boolean>;
  markReady(
    id: string,
    tokens: LinkedInTokenSet,
    organizations: readonly LinkedInOrganizationAsset[],
  ): Promise<void>;
  markFailed(id: string, code: string, message: string): Promise<void>;
  completeSession(id: string): Promise<void>;
  /** Descarta sesiones previas no completadas del mismo usuario y marca. */
  invalidateActiveSessions(brandId: string, userId: string): Promise<void>;
  deleteExpired(now: Date): Promise<void>;
}
