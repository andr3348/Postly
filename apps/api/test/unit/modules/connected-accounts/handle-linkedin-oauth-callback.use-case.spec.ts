import { LinkedInOAuthError } from '../../../../src/shared/errors.js';
import { HandleLinkedInOAuthCallbackUseCase } from '../../../../src/modules/connected-accounts/application/handle-linkedin-oauth-callback.use-case.js';
import {
  BASE_BRAND,
  BASE_LINKEDIN_TOKENS,
  BASE_ORGANIZATION,
  linkedInSession,
  stubLinkedInOAuthClient,
  stubLinkedInOAuthSessionsRepository,
} from './test-stubs.js';

describe('HandleLinkedInOAuthCallbackUseCase', () => {
  it('exchanges the code, marks the session READY and redirects to the dashboard', async () => {
    const ready: Array<{
      id: string;
      tokens: unknown;
      organizations: unknown;
    }> = [];
    const sessions = stubLinkedInOAuthSessionsRepository({
      findByStateHash: async () =>
        linkedInSession({ status: 'PENDING', organizations: null, tokens: null }),
      markReady: async (id, tokens, organizations) => {
        ready.push({ id, tokens, organizations });
      },
    });
    const useCase = new HandleLinkedInOAuthCallbackUseCase(
      sessions,
      stubLinkedInOAuthClient(),
    );

    const result = await useCase.execute({ code: 'valid-code', state: 'state-1' });

    expect(ready).toEqual([
      {
        id: 'linkedin-session-1',
        tokens: BASE_LINKEDIN_TOKENS,
        organizations: [BASE_ORGANIZATION],
      },
    ]);
    const url = new URL(result.redirectUrl);
    expect(url.pathname).toBe('/dashboard/accounts');
    expect(url.searchParams.get('linkedin_session')).toBe('linkedin-session-1');
    expect(url.searchParams.get('linkedin_brand')).toBe(BASE_BRAND.id);
  });

  it('marks the session failed when the user cancels', async () => {
    const failed: Array<{ id: string; code: string; message: string }> = [];
    const sessions = stubLinkedInOAuthSessionsRepository({
      findByStateHash: async () =>
        linkedInSession({ status: 'PENDING', organizations: null, tokens: null }),
      markFailed: async (id, code, message) => {
        failed.push({ id, code, message });
      },
    });
    const useCase = new HandleLinkedInOAuthCallbackUseCase(
      sessions,
      stubLinkedInOAuthClient(),
    );

    const result = await useCase.execute({ error: 'user_cancelled_authorize', state: 'state-1' });

    expect(failed).toEqual([
      {
        id: 'linkedin-session-1',
        code: 'LINKEDIN_OAUTH_DENIED',
        message: 'Cancelaste la conexión con LinkedIn. Puedes intentarlo de nuevo.',
      },
    ]);
    expect(result.redirectUrl).toContain('linkedin_session=linkedin-session-1');
  });

  it('explains missing Community Management API on unauthorized_scope_error', async () => {
    const failed: Array<{ id: string; code: string; message: string }> = [];
    const sessions = stubLinkedInOAuthSessionsRepository({
      findByStateHash: async () =>
        linkedInSession({ status: 'PENDING', organizations: null, tokens: null }),
      markFailed: async (id, code, message) => {
        failed.push({ id, code, message });
      },
    });
    const useCase = new HandleLinkedInOAuthCallbackUseCase(
      sessions,
      stubLinkedInOAuthClient(),
    );

    await useCase.execute({
      error: 'unauthorized_scope_error',
      errorDescription: 'The requested scope is not authorized',
      state: 'state-1',
    });

    expect(failed[0]?.code).toBe('LINKEDIN_SCOPE_MISSING');
    expect(failed[0]?.message).toContain('Community Management API');
  });

  it('marks the session failed when LinkedIn does not grant organization scopes', async () => {
    const failed: Array<{ id: string; code: string }> = [];
    let listCalled = false;
    const sessions = stubLinkedInOAuthSessionsRepository({
      findByStateHash: async () =>
        linkedInSession({ status: 'PENDING', organizations: null, tokens: null }),
      markFailed: async (id, code) => {
        failed.push({ id, code });
      },
    });
    const client = stubLinkedInOAuthClient({
      exchangeCodeForToken: async () => ({
        ...BASE_LINKEDIN_TOKENS,
        scope: 'openid profile w_member_social',
      }),
      listAdministeredOrganizations: async () => {
        listCalled = true;
        return [BASE_ORGANIZATION];
      },
    });
    const useCase = new HandleLinkedInOAuthCallbackUseCase(sessions, client);

    await useCase.execute({ code: 'valid-code', state: 'state-1' });

    expect(failed).toEqual([
      { id: 'linkedin-session-1', code: 'LINKEDIN_SCOPE_MISSING' },
    ]);
    expect(listCalled).toBe(false);
  });

  it('marks the session failed when LinkedIn returns no organizations', async () => {
    const failed: Array<{ id: string; code: string }> = [];
    const sessions = stubLinkedInOAuthSessionsRepository({
      findByStateHash: async () =>
        linkedInSession({ status: 'PENDING', organizations: null, tokens: null }),
      markFailed: async (id, code) => {
        failed.push({ id, code });
      },
    });
    const client = stubLinkedInOAuthClient({
      listAdministeredOrganizations: async () => {
        throw new LinkedInOAuthError(
          'LINKEDIN_NO_ORGANIZATIONS',
          'sin páginas',
        );
      },
    });
    const useCase = new HandleLinkedInOAuthCallbackUseCase(sessions, client);

    await useCase.execute({ code: 'valid-code', state: 'state-1' });

    expect(failed).toEqual([
      { id: 'linkedin-session-1', code: 'LINKEDIN_NO_ORGANIZATIONS' },
    ]);
  });

  it('does not expose a session for an invalid state', async () => {
    const useCase = new HandleLinkedInOAuthCallbackUseCase(
      stubLinkedInOAuthSessionsRepository(),
      stubLinkedInOAuthClient(),
    );

    const result = await useCase.execute({ code: 'code', state: 'unknown' });

    expect(result.redirectUrl).toContain('linkedin_error=expired');
  });
});
