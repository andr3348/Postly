import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpLinkedInOAuthClient } from '../../../../src/modules/connected-accounts/infrastructure/http-linkedin-oauth.client.js';
import type { LinkedInOAuthOptions } from '../../../../src/modules/connected-accounts/infrastructure/linkedin-oauth.options.js';

const OPTIONS: LinkedInOAuthOptions = {
  clientId: 'client-id',
  clientSecret: 'client-secret',
  redirectUri: 'https://example.test/api/connected-accounts/linkedin/oauth/callback',
  webAppUrl: 'https://example.test',
  apiVersion: '202610',
  scopes: ['w_organization_social', 'rw_organization_admin'],
};

describe('HttpLinkedInOAuthClient', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds the authorization URL with encoded scopes', () => {
    const client = new HttpLinkedInOAuthClient(OPTIONS);
    const url = new URL(client.buildAuthorizationUrl('state-1'));

    expect(url.origin + url.pathname).toBe(
      'https://www.linkedin.com/oauth/v2/authorization',
    );
    expect(url.searchParams.get('scope')).toBe(
      'w_organization_social rw_organization_admin',
    );
    expect(url.toString()).toContain('scope=w_organization_social%20rw_organization_admin');
  });

  it('exchanges the code and keeps the refresh token expiry', async () => {
    const fetchMock = vi.fn(
      async (_input: URL, _init?: RequestInit) =>
        new Response(
          JSON.stringify({
            access_token: 'access-1',
            expires_in: 5184000,
            refresh_token: 'refresh-1',
            refresh_token_expires_in: 31536000,
            scope: 'w_organization_social rw_organization_admin',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = new HttpLinkedInOAuthClient(OPTIONS);
    const tokens = await client.exchangeCodeForToken('code-1');

    expect(tokens.accessToken).toBe('access-1');
    expect(tokens.refreshToken).toBe('refresh-1');
    expect(tokens.scope).toBe('w_organization_social rw_organization_admin');
    expect(tokens.expiresAt).not.toBeNull();
    expect(tokens.refreshTokenExpiresAt).not.toBeNull();
    const [calledUrl, init] = fetchMock.mock.calls[0]!;
    expect(String(calledUrl)).toBe('https://www.linkedin.com/oauth/v2/accessToken');
    expect(init!.method).toBe('POST');
    expect(new Headers(init!.headers).get('Content-Type')).toBe(
      'application/x-www-form-urlencoded',
    );
    const body = (init!.body as URLSearchParams).toString();
    expect(body).toContain('grant_type=authorization_code');
    expect(body).toContain('code=code-1');
  });

  it('lists administered organizations and resolves their names', async () => {
    const calls: Array<{ url: URL; headers: Headers }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: URL, init?: RequestInit) => {
        calls.push({ url: input, headers: new Headers(init?.headers) });
        if (input.toString().includes('/rest/organizationAcls')) {
          return new Response(
            JSON.stringify({
              elements: [
                {
                  role: 'ADMINISTRATOR',
                  state: 'APPROVED',
                  organizationTarget: 'urn:li:organization:123',
                },
              ],
              paging: { count: 1, start: 0 },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(
          JSON.stringify({
            results: {
              '123': { localizedName: 'Alma Quinta', vanityName: 'alma-quinta' },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const client = new HttpLinkedInOAuthClient(OPTIONS);
    const organizations = await client.listAdministeredOrganizations('access-1');

    expect(organizations).toEqual([
      { id: '123', name: 'Alma Quinta', vanityName: null },
    ]);
    expect(calls[0]?.headers.get('LinkedIn-Version')).toBe('202610');
    expect(calls[0]?.headers.get('X-Restli-Protocol-Version')).toBe('2.0.0');
    expect(calls[0]?.url.searchParams.get('q')).toBe('roleAssignee');
    expect(calls[0]?.url.searchParams.get('role')).toBeNull();
  });

  it('includes content administrators and sponsored content posters', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: URL) => {
        if (input.toString().includes('/rest/organizationAcls')) {
          return new Response(
            JSON.stringify({
              elements: [
                {
                  role: 'CONTENT_ADMINISTRATOR',
                  organizationTarget: 'urn:li:organization:456',
                },
                {
                  role: 'DIRECT_SPONSORED_CONTENT_POSTER',
                  organizationTarget: 'urn:li:organization:789',
                },
                {
                  role: 'ANALYST',
                  organizationTarget: 'urn:li:organization:111',
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(
          JSON.stringify({
            results: {
              '456': { localizedName: 'Contenido' },
              '789': { localizedName: 'Patrocinado' },
              '111': { localizedName: 'Analista' },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const client = new HttpLinkedInOAuthClient(OPTIONS);
    const organizations = await client.listAdministeredOrganizations('access-1');

    expect(organizations.map((organization) => organization.id)).toEqual(['456', '789']);
  });

  it('accepts a content administrator role when completing the page', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            elements: [
              {
                role: 'CONTENT_ADMINISTRATOR',
                organizationTarget: 'urn:li:organization:123',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    const client = new HttpLinkedInOAuthClient(OPTIONS);

    await expect(client.assertOrganizationAccess('access-1', '123')).resolves.toBeUndefined();
  });

  it('rejects a role without publishing permissions', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            elements: [
              {
                role: 'ANALYST',
                organizationTarget: 'urn:li:organization:123',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    const client = new HttpLinkedInOAuthClient(OPTIONS);

    await expect(client.assertOrganizationAccess('access-1', '123')).rejects.toMatchObject({
      code: 'LINKEDIN_ORGANIZATION_NOT_ADMIN',
    });
  });

  it('maps a 401 to a token-expired error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ status: 401, message: 'expired' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    const client = new HttpLinkedInOAuthClient(OPTIONS);

    await expect(client.listAdministeredOrganizations('access-1')).rejects.toMatchObject({
      code: 'LINKEDIN_TOKEN_EXPIRED',
    });
  });
});
