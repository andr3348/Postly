import {
  isR2PrivateEndpoint,
  isSafePublicHttpsUrl,
} from '../../../src/shared/network-safety.js';

describe('isSafePublicHttpsUrl', () => {
  it.each([
    'https://account-1.r2.cloudflarestorage.com',
    'https://pub-abc123.r2.dev',
    'https://cdn.example.com',
    'https://example.com:443',
    'https://eu.r2.test',
  ])('acepta %s', (url) => {
    expect(isSafePublicHttpsUrl(url)).toBe(true);
  });

  it.each([
    'http://example.com',
    'ftp://example.com',
    'not-a-url',
    'https://localhost',
    'https://foo.localhost',
    'https://foo.local',
    'https://foo.internal',
    'https://metadata.google.internal',
    'https://127.0.0.1',
    'https://10.1.2.3',
    'https://172.16.0.1',
    'https://192.168.1.1',
    'https://169.254.169.254',
    'https://100.64.0.1',
    'https://[::1]',
    'https://[fe80::1]',
    'https://[fc00::1]',
    'https://[fd12::1]',
    'https://[::ffff:127.0.0.1]',
    'https://user:pass@example.com',
    'https://example.com:8443',
  ])('rechaza %s', (url) => {
    expect(isSafePublicHttpsUrl(url)).toBe(false);
  });
});

describe('isR2PrivateEndpoint', () => {
  it('detecta el endpoint S3 privado de R2', () => {
    expect(
      isR2PrivateEndpoint(
        'https://account-1.r2.cloudflarestorage.com/postly-media',
      ),
    ).toBe(true);
    expect(isR2PrivateEndpoint('https://pub-abc.r2.dev')).toBe(false);
    expect(isR2PrivateEndpoint('no-es-url')).toBe(false);
  });
});
