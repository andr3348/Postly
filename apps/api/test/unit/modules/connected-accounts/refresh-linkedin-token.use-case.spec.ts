import { LinkedInOAuthError } from '../../../../src/shared/errors.js';
import { RefreshLinkedInTokenUseCase } from '../../../../src/modules/connected-accounts/application/refresh-linkedin-token.use-case.js';
import type {
  ConnectedAccountWithCredentials,
} from '../../../../src/modules/connected-accounts/domain/connected-account.entity.js';
import type { UpdateAccountTokensPayload } from '../../../../src/modules/connected-accounts/domain/ports/connected-accounts.repository.js';
import {
  BASE_ACCOUNT,
  stubConnectedAccountsRepository,
  stubLinkedInOAuthClient,
} from './test-stubs.js';

function linkedInCredentials(
  overrides: Partial<ConnectedAccountWithCredentials> = {},
): ConnectedAccountWithCredentials {
  return {
    ...BASE_ACCOUNT,
    platform: 'LINKEDIN',
    authType: 'LINKEDIN_OAUTH',
    accessToken: 'old-access',
    refreshToken: 'old-refresh',
    expiresAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
    refreshTokenExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    hasRefreshToken: true,
    scope: 'w_organization_social',
    ...overrides,
  };
}

describe('RefreshLinkedInTokenUseCase', () => {
  it('renews the access token when it expires within the window', async () => {
    const updates: UpdateAccountTokensPayload[] = [];
    let refreshes = 0;
    const accounts = stubConnectedAccountsRepository({
      updateTokens: async (_brandId, _platform, payload) => {
        updates.push(payload);
        return BASE_ACCOUNT;
      },
    });
    const client = stubLinkedInOAuthClient({
      refreshAccessToken: async () => {
        refreshes += 1;
        return {
          accessToken: 'new-access',
          refreshToken: 'new-refresh',
          expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
          refreshTokenExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
          scope: 'w_organization_social rw_organization_admin',
        };
      },
    });
    const useCase = new RefreshLinkedInTokenUseCase(accounts, client);

    await useCase.execute({
      brandId: 'brand-1',
      account: linkedInCredentials(),
    });

    expect(refreshes).toBe(1);
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
    });
  });

  it('marks the account expired when there is no refresh token', async () => {
    const expired: string[][] = [];
    const accounts = stubConnectedAccountsRepository({
      markExpired: async (_brandId, platforms) => {
        expired.push(platforms);
      },
    });
    const useCase = new RefreshLinkedInTokenUseCase(
      accounts,
      stubLinkedInOAuthClient(),
    );

    await useCase.execute({
      brandId: 'brand-1',
      account: linkedInCredentials({
        refreshToken: null,
        hasRefreshToken: false,
        expiresAt: new Date(Date.now() - 1000),
      }),
    });

    expect(expired).toEqual([['LINKEDIN']]);
  });

  it('marks the account expired when the refresh token already expired', async () => {
    const expired: string[][] = [];
    const accounts = stubConnectedAccountsRepository({
      markExpired: async (_brandId, platforms) => {
        expired.push(platforms);
      },
    });
    const client = stubLinkedInOAuthClient({
      refreshAccessToken: async () => {
        throw new Error('no debe llamar a LinkedIn');
      },
    });
    const useCase = new RefreshLinkedInTokenUseCase(accounts, client);

    await useCase.execute({
      brandId: 'brand-1',
      account: linkedInCredentials({
        refreshTokenExpiresAt: new Date(Date.now() - 1000),
      }),
    });

    expect(expired).toEqual([['LINKEDIN']]);
  });

  it('marks the account expired when LinkedIn rejects the refresh', async () => {
    const expired: string[][] = [];
    const accounts = stubConnectedAccountsRepository({
      markExpired: async (_brandId, platforms) => {
        expired.push(platforms);
      },
    });
    const client = stubLinkedInOAuthClient({
      refreshAccessToken: async () => {
        throw new LinkedInOAuthError('LINKEDIN_REFRESH_FAILED', 'rechazado');
      },
    });
    const useCase = new RefreshLinkedInTokenUseCase(accounts, client);

    await useCase.execute({
      brandId: 'brand-1',
      account: linkedInCredentials(),
    });

    expect(expired).toEqual([['LINKEDIN']]);
  });
});
