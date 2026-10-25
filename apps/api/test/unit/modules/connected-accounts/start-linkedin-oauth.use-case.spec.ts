import { BrandNotFoundError, LinkedInOAuthError } from '../../../../src/shared/errors.js';
import { StartLinkedInOAuthUseCase } from '../../../../src/modules/connected-accounts/application/start-linkedin-oauth.use-case.js';
import { hashLinkedInOAuthState } from '../../../../src/modules/connected-accounts/application/linkedin-oauth-state.js';
import type { CreateLinkedInOAuthSessionInput } from '../../../../src/modules/connected-accounts/domain/ports/linkedin-oauth-sessions.repository.js';
import {
  BASE_BRAND,
  linkedInSession,
  stubBrandsRepository,
  stubLinkedInOAuthClient,
  stubLinkedInOAuthSessionsRepository,
} from './test-stubs.js';

describe('StartLinkedInOAuthUseCase', () => {
  it('stores only the state hash and returns the dialog URL', async () => {
    const created: CreateLinkedInOAuthSessionInput[] = [];
    const invalidated: string[] = [];
    const sessions = stubLinkedInOAuthSessionsRepository({
      createSession: async (input) => {
        created.push(input);
        return linkedInSession({
          status: 'PENDING',
          organizations: null,
          tokens: null,
          ...input,
        });
      },
      invalidateActiveSessions: async (brandId, userId) => {
        invalidated.push(`${brandId}:${userId}`);
      },
    });
    const useCase = new StartLinkedInOAuthUseCase(
      stubBrandsRepository(),
      sessions,
      stubLinkedInOAuthClient(),
    );

    const result = await useCase.execute({ brandId: BASE_BRAND.id, userId: 'user-1' });

    const rawState = new URL(result.authorizationUrl).searchParams.get('state');
    expect(rawState).not.toBeNull();
    expect(created).toHaveLength(1);
    expect(created[0]?.stateHash).toBe(hashLinkedInOAuthState(rawState ?? ''));
    expect(created[0]?.stateHash).not.toBe(rawState);
    expect(created[0]?.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(invalidated).toEqual([`${BASE_BRAND.id}:user-1`]);
  });

  it('fails before creating a session when LinkedIn is not configured', async () => {
    const sessions = stubLinkedInOAuthSessionsRepository({
      createSession: async () => {
        throw new Error('no debe crear sesión sin configuración');
      },
    });
    const client = stubLinkedInOAuthClient({
      buildAuthorizationUrl: () => {
        throw new LinkedInOAuthError(
          'LINKEDIN_OAUTH_NOT_CONFIGURED',
          'sin configurar',
          503,
        );
      },
    });
    const useCase = new StartLinkedInOAuthUseCase(
      stubBrandsRepository(),
      sessions,
      client,
    );

    await expect(
      useCase.execute({ brandId: BASE_BRAND.id, userId: 'user-1' }),
    ).rejects.toMatchObject({ code: 'LINKEDIN_OAUTH_NOT_CONFIGURED', httpStatus: 503 });
  });

  it('throws BrandNotFoundError for an unknown brand', async () => {
    const useCase = new StartLinkedInOAuthUseCase(
      stubBrandsRepository({ findById: async () => null }),
      stubLinkedInOAuthSessionsRepository(),
      stubLinkedInOAuthClient(),
    );

    await expect(
      useCase.execute({ brandId: 'missing', userId: 'user-1' }),
    ).rejects.toBeInstanceOf(BrandNotFoundError);
  });
});
