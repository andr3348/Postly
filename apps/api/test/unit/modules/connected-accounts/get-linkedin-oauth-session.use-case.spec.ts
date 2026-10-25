import { LinkedInOAuthError } from '../../../../src/shared/errors.js';
import { GetLinkedInOAuthSessionUseCase } from '../../../../src/modules/connected-accounts/application/get-linkedin-oauth-session.use-case.js';
import {
  BASE_ORGANIZATION,
  linkedInSession,
  stubBrandsRepository,
  stubLinkedInOAuthSessionsRepository,
} from './test-stubs.js';

describe('GetLinkedInOAuthSessionUseCase', () => {
  it('returns organizations without tokens', async () => {
    const useCase = new GetLinkedInOAuthSessionUseCase(
      stubBrandsRepository(),
      stubLinkedInOAuthSessionsRepository({
        getSession: async () => linkedInSession(),
      }),
    );

    const result = await useCase.execute({
      brandId: 'brand-1',
      userId: 'user-1',
      sessionId: 'linkedin-session-1',
    });

    expect(result).toEqual({
      id: 'linkedin-session-1',
      status: 'READY',
      errorCode: null,
      errorMessage: null,
      organizations: [BASE_ORGANIZATION],
    });
    expect(result).not.toHaveProperty('tokens');
  });

  it('rejects a session owned by another user', async () => {
    const useCase = new GetLinkedInOAuthSessionUseCase(
      stubBrandsRepository(),
      stubLinkedInOAuthSessionsRepository({
        getSession: async () => linkedInSession({ userId: 'other' }),
      }),
    );

    await expect(
      useCase.execute({
        brandId: 'brand-1',
        userId: 'user-1',
        sessionId: 'linkedin-session-1',
      }),
    ).rejects.toBeInstanceOf(LinkedInOAuthError);
  });

  it('rejects an expired session', async () => {
    const useCase = new GetLinkedInOAuthSessionUseCase(
      stubBrandsRepository(),
      stubLinkedInOAuthSessionsRepository({
        getSession: async () =>
          linkedInSession({ expiresAt: new Date(Date.now() - 1000) }),
      }),
    );

    await expect(
      useCase.execute({
        brandId: 'brand-1',
        userId: 'user-1',
        sessionId: 'linkedin-session-1',
      }),
    ).rejects.toMatchObject({ code: 'LINKEDIN_OAUTH_EXPIRED' });
  });
});
