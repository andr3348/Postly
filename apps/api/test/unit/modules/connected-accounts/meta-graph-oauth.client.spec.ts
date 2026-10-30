import { MetaGraphOAuthClient } from '../../../../src/modules/connected-accounts/infrastructure/meta-graph-oauth.client.js';

const OPTIONS = {
  appId: 'app-id',
  appSecret: 'app-secret',
  redirectUri: 'http://localhost:3001/api/connected-accounts/meta/oauth/callback',
  configId: null,
  graphVersion: 'v25.0',
  webAppUrl: 'http://localhost:3000',
  scopes: ['pages_show_list', 'pages_manage_posts'],
};

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('MetaGraphOAuthClient', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('construye el diálogo con scope cuando no hay config_id', () => {
    const client = new MetaGraphOAuthClient(OPTIONS);

    const url = new URL(client.buildAuthorizationUrl('state-1'));

    expect(url.origin).toBe('https://www.facebook.com');
    expect(url.pathname).toBe('/v25.0/dialog/oauth');
    expect(url.searchParams.get('client_id')).toBe('app-id');
    expect(url.searchParams.get('redirect_uri')).toBe(OPTIONS.redirectUri);
    expect(url.searchParams.get('state')).toBe('state-1');
    expect(url.searchParams.get('scope')).toBe('pages_show_list,pages_manage_posts');
    expect(url.searchParams.has('config_id')).toBe(false);
  });

  it('usa config_id y override_default_response_type cuando está configurado', () => {
    const client = new MetaGraphOAuthClient({
      ...OPTIONS,
      configId: 'config-1',
    });

    const url = new URL(client.buildAuthorizationUrl('state-1'));

    expect(url.searchParams.get('config_id')).toBe('config-1');
    expect(url.searchParams.get('override_default_response_type')).toBe('true');
    expect(url.searchParams.get('scope')).toBeNull();
  });

  it('mapea errores de Graph y redacta credenciales del mensaje', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        response(
          {
            error: {
              code: 100,
              error_subcode: 33,
              message: 'Bad request access_token=super-secret',
              fbtrace_id: 'trace-1',
            },
          },
          400,
        ),
      ),
    );
    const client = new MetaGraphOAuthClient(OPTIONS);

    const error = await client.listPages('user-token').catch((cause: unknown) => cause);

    expect(error).toMatchObject({
      code: 'META_GRAPH_ERROR',
      httpStatus: 400,
    });
    expect((error as Error).message).toMatch(/access_token=\[redacted\]/);
  });

  it('clasifica 190 como token vencido', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        response(
          {
            error: {
              code: 190,
              message: 'Invalid token',
            },
          },
          400,
        ),
      ),
    );
    const client = new MetaGraphOAuthClient(OPTIONS);

    await expect(client.listPages('user-token')).rejects.toMatchObject({
      code: 'META_TOKEN_EXPIRED',
      httpStatus: 400,
    });
  });

  it('clasifica un fallo de red como 502', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('network down')),
    );
    const client = new MetaGraphOAuthClient(OPTIONS);

    await expect(client.listPages('user-token')).rejects.toMatchObject({
      code: 'META_GRAPH_ERROR',
      httpStatus: 502,
    });
  });
});
