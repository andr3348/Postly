import { LinkedInOAuthError } from '../../../../src/shared/errors.js';
import { CompleteLinkedInOAuthUseCase } from '../../../../src/modules/connected-accounts/application/complete-linkedin-oauth.use-case.js';
import type { UpsertAccountPayload } from '../../../../src/modules/connected-accounts/domain/ports/connected-accounts.repository.js';
import {
  BASE_ACCOUNT,
  BASE_LINKEDIN_TOKENS,
  BASE_ORGANIZATION,
  linkedInSession,
  stubBrandsRepository,
  stubConnectedAccountsRepository,
  stubLinkedInOAuthClient,
  stubLinkedInOAuthSessionsRepository,
} from './test-stubs.js';

describe('CompleteLinkedInOAuthUseCase', () => {
  it('persists the selected organization as LINKEDIN_OAUTH', async () => {
    const payloads: UpsertAccountPayload[] = [];
    const completed: string[] = [];
    const accounts = stubConnectedAccountsRepository({
      upsertAccount: async (brandId, payload) => {
        payloads.push(payload);
        return {
          ...BASE_ACCOUNT,
          brandId,
          platform: 'LINKEDIN',
          authType: 'LINKEDIN_OAUTH',
          externalAccountId: payload.externalAccountId,
          accountName: payload.accountName,
        };
      },
    });
    const sessions = stubLinkedInOAuthSessionsRepository({
      getSession: async () => linkedInSession(),
      completeSession: async (id) => {
        completed.push(id);
      },
    });
    const useCase = new CompleteLinkedInOAuthUseCase(
      stubBrandsRepository(),
      accounts,
      sessions,
      stubLinkedInOAuthClient(),
    );

    const result = await useCase.execute({
      brandId: 'brand-1',
      userId: 'user-1',
      sessionId: 'linkedin-session-1',
      organizationId: BASE_ORGANIZATION.id,
    });

    expect(payloads).toEqual([
      {
        platform: 'LINKEDIN',
        accountName: BASE_ORGANIZATION.name,
        externalAccountId: BASE_ORGANIZATION.id,
        accessToken: BASE_LINKEDIN_TOKENS.accessToken,
        refreshToken: BASE_LINKEDIN_TOKENS.refreshToken,
        expiresAt: BASE_LINKEDIN_TOKENS.expiresAt,
        refreshTokenExpiresAt: BASE_LINKEDIN_TOKENS.refreshTokenExpiresAt,
        scope: BASE_LINKEDIN_TOKENS.scope,
        status: 'CONNECTED',
        authType: 'LINKEDIN_OAUTH',
        metaPageId: null,
      },
    ]);
    expect(result.account.authType).toBe('LINKEDIN_OAUTH');
    expect(completed).toEqual(['linkedin-session-1']);
  });

  it('rejects an organization that is not in the session', async () => {
    const useCase = new CompleteLinkedInOAuthUseCase(
      stubBrandsRepository(),
      stubConnectedAccountsRepository(),
      stubLinkedInOAuthSessionsRepository({
        getSession: async () => linkedInSession(),
      }),
      stubLinkedInOAuthClient(),
    );

    await expect(
      useCase.execute({
        brandId: 'brand-1',
        userId: 'user-1',
        sessionId: 'linkedin-session-1',
        organizationId: 'other-org',
      }),
    ).rejects.toBeInstanceOf(LinkedInOAuthError);
  });

  it('marks the session failed when the token already expired', async () => {
    const failed: string[] = [];
    const sessions = stubLinkedInOAuthSessionsRepository({
      getSession: async () =>
        linkedInSession({
          tokens: {
            ...BASE_LINKEDIN_TOKENS,
            expiresAt: new Date(Date.now() - 1000),
          },
        }),
      markFailed: async (_id, code) => {
        failed.push(code);
      },
    });
    const useCase = new CompleteLinkedInOAuthUseCase(
      stubBrandsRepository(),
      stubConnectedAccountsRepository(),
      sessions,
      stubLinkedInOAuthClient(),
    );

    await expect(
      useCase.execute({
        brandId: 'brand-1',
        userId: 'user-1',
        sessionId: 'linkedin-session-1',
        organizationId: BASE_ORGANIZATION.id,
      }),
    ).rejects.toMatchObject({ code: 'LINKEDIN_TOKEN_EXPIRED' });
    expect(failed).toEqual(['LINKEDIN_TOKEN_EXPIRED']);
  });
});
