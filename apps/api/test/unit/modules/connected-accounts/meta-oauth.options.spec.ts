import type { ConfigService } from '@nestjs/config';
import { resolveMetaOAuthOptions } from '../../../../src/modules/connected-accounts/infrastructure/meta-oauth.options.js';

const BASE = {
  META_APP_ID: '123456789012345',
  META_APP_SECRET: 'app-secret',
  META_OAUTH_REDIRECT_URI:
    'http://localhost:3001/api/connected-accounts/meta/oauth/callback',
  WEB_APP_URL: 'http://localhost:3000',
  META_OAUTH_CONFIG_ID: '987654321098765',
} as const;

function config(values: Record<string, string>): ConfigService {
  return {
    get: (key: string) => values[key],
  } as unknown as ConfigService;
}

describe('resolveMetaOAuthOptions', () => {
  it('accepts numeric Meta app and config IDs', () => {
    const options = resolveMetaOAuthOptions(config({ ...BASE }));

    expect(options).toMatchObject({
      appId: BASE.META_APP_ID,
      configId: BASE.META_OAUTH_CONFIG_ID,
      redirectUri: BASE.META_OAUTH_REDIRECT_URI,
    });
  });

  it('rejects placeholders or non-numeric app IDs before redirecting', () => {
    expect(
      resolveMetaOAuthOptions(
        config({ ...BASE, META_APP_ID: 'your_meta_app_id' }),
      ),
    ).toBeNull();
    expect(
      resolveMetaOAuthOptions(config({ ...BASE, META_APP_ID: '2156abc' })),
    ).toBeNull();
  });

  it('rejects a non-numeric config ID instead of sending it to Meta', () => {
    expect(
      resolveMetaOAuthOptions(
        config({ ...BASE, META_OAUTH_CONFIG_ID: 'config-invalid' }),
      ),
    ).toBeNull();
  });

  it('requests the Instagram insights scope by default', () => {
    const options = resolveMetaOAuthOptions(
      config({ ...BASE, META_OAUTH_CONFIG_ID: '' }),
    );

    expect(options?.scopes).toEqual(
      expect.arrayContaining([
        'instagram_basic',
        'instagram_content_publish',
        'instagram_manage_insights',
      ]),
    );
  });

  it('keeps an explicit scope list instead of the defaults', () => {
    const options = resolveMetaOAuthOptions(
      config({
        ...BASE,
        META_OAUTH_CONFIG_ID: '',
        META_OAUTH_SCOPES: 'pages_show_list,instagram_basic',
      }),
    );

    expect(options?.scopes).toEqual(['pages_show_list', 'instagram_basic']);
  });

  it('allows an empty config ID and keeps scopes', () => {
    const options = resolveMetaOAuthOptions(
      config({ ...BASE, META_OAUTH_CONFIG_ID: '' }),
    );

    expect(options?.configId).toBeNull();
    expect(options?.scopes).toContain('pages_show_list');
  });
});
