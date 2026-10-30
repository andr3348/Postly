import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ConfigService } from '@nestjs/config';
import { HttpAccountVerifier } from '../../../../src/modules/connected-accounts/infrastructure/http-account-verifier.js';
import { InvalidAccountCredentialsError } from '../../../../src/shared/errors.js';

function verifier(): HttpAccountVerifier {
  return new HttpAccountVerifier({
    get: (key: string) => (key === 'LINKEDIN_API_VERSION' ? '202610' : undefined),
  } as unknown as ConfigService);
}

describe('HttpAccountVerifier (LinkedIn)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('accepts a content administrator and returns the page name', async () => {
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
                  role: 'CONTENT_ADMINISTRATOR',
                  organizationTarget: 'urn:li:organization:123',
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(
          JSON.stringify({ localizedName: 'Alma Quinta', id: 123 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const result = await verifier().verify({
      platform: 'LINKEDIN',
      externalAccountId: '123',
      accessToken: 'access-1',
    });

    expect(result.displayName).toBe('Alma Quinta');
    expect(calls[0]?.headers.get('LinkedIn-Version')).toBe('202610');
    expect(calls[0]?.headers.get('X-Restli-Protocol-Version')).toBe('2.0.0');
    expect(calls[0]?.url.searchParams.get('organization')).toBe(
      'urn:li:organization:123',
    );
  });

  it('rejects a token without a publishing role', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            elements: [
              { role: 'ANALYST', organizationTarget: 'urn:li:organization:123' },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    await expect(
      verifier().verify({
        platform: 'LINKEDIN',
        externalAccountId: '123',
        accessToken: 'access-1',
      }),
    ).rejects.toBeInstanceOf(InvalidAccountCredentialsError);
  });

  it('rejects an invalid organization identifier without calling LinkedIn', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      verifier().verify({
        platform: 'LINKEDIN',
        externalAccountId: 'not-an-org',
        accessToken: 'access-1',
      }),
    ).rejects.toBeInstanceOf(InvalidAccountCredentialsError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
