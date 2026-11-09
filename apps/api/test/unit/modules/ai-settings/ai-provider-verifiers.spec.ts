import { HttpGeminiVerifier } from '../../../../src/modules/ai-settings/infrastructure/http-gemini-verifier.js';
import { HttpFalVerifier } from '../../../../src/modules/ai-settings/infrastructure/http-fal-verifier.js';
import { R2VerifierAdapter } from '../../../../src/modules/ai-settings/infrastructure/r2-verifier.js';
import type { R2Config } from '../../../../src/modules/ai-settings/domain/ports/ai-config.resolver.js';

function response(status = 200): Response {
  return new Response('{}', {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const R2_CONFIG: R2Config = {
  accountId: 'account-1',
  accessKeyId: 'access',
  secretAccessKey: 'secret',
  bucket: 'bucket',
  publicBaseUrl: 'https://pub.example.com',
  endpoint: 'https://account-1.r2.cloudflarestorage.com',
  maxUploadBytes: 1024,
};

describe('HttpGeminiVerifier', () => {
  it('valida la clave y el modelo con peticiones de solo lectura', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response());
    const verifier = new HttpGeminiVerifier({ fetchFn: fetchMock });

    await expect(
      verifier.verify({ apiKey: 'key', model: 'gemini-3.8-flash' }),
    ).resolves.toEqual({ detail: 'gemini-3.8-flash' });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/v1beta/models');
    expect(init.headers).toMatchObject({ 'x-goog-api-key': 'key' });
  });

  it('mapea una clave rechazada a GEMINI_AUTH_FAILED', async () => {
    const verifier = new HttpGeminiVerifier({
      fetchFn: vi.fn().mockResolvedValue(response(403)),
    });

    await expect(
      verifier.verify({ apiKey: 'bad', model: null }),
    ).rejects.toMatchObject({
      provider: 'GEMINI',
      code: 'GEMINI_AUTH_FAILED',
    });
  });

  it('mapea un modelo inexistente a GEMINI_MODEL_NOT_FOUND', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response(200))
      .mockResolvedValueOnce(response(404));
    const verifier = new HttpGeminiVerifier({ fetchFn: fetchMock });

    await expect(
      verifier.verify({ apiKey: 'key', model: 'missing-model' }),
    ).rejects.toMatchObject({
      provider: 'GEMINI',
      code: 'GEMINI_MODEL_NOT_FOUND',
    });
  });
});

describe('HttpFalVerifier', () => {
  it('valida la clave contra el listado de modelos', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response());
    const verifier = new HttpFalVerifier({ fetchFn: fetchMock });

    await expect(verifier.verify({ apiKey: 'fal-key' })).resolves.toEqual({
      detail: null,
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.fal.ai/v1/models?limit=1');
    expect(init.headers).toMatchObject({ Authorization: 'Key fal-key' });
  });

  it('mapea una clave rechazada a FAL_AUTH_FAILED', async () => {
    const verifier = new HttpFalVerifier({
      fetchFn: vi.fn().mockResolvedValue(response(401)),
    });

    await expect(verifier.verify({ apiKey: 'bad' })).rejects.toMatchObject({
      provider: 'FAL',
      code: 'FAL_AUTH_FAILED',
    });
  });
});

describe('R2VerifierAdapter', () => {
  it('hace HeadBucket y devuelve el bucket validado', async () => {
    const send = vi.fn().mockResolvedValue({});
    const verifier = new R2VerifierAdapter({
      createClient: () => ({ send }),
    });

    await expect(verifier.verify(R2_CONFIG)).resolves.toEqual({
      detail: 'bucket',
    });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('mapea credenciales rechazadas a R2_AUTH_FAILED', async () => {
    const verifier = new R2VerifierAdapter({
      createClient: () => ({
        send: vi.fn().mockRejectedValue({
          name: 'InvalidAccessKeyId',
          $metadata: { httpStatusCode: 403 },
        }),
      }),
    });

    await expect(verifier.verify(R2_CONFIG)).rejects.toMatchObject({
      provider: 'R2',
      code: 'R2_AUTH_FAILED',
    });
  });

  it('mapea un bucket inexistente a R2_BUCKET_NOT_FOUND', async () => {
    const verifier = new R2VerifierAdapter({
      createClient: () => ({
        send: vi.fn().mockRejectedValue({
          name: 'NoSuchBucket',
          $metadata: { httpStatusCode: 404 },
        }),
      }),
    });

    await expect(verifier.verify(R2_CONFIG)).rejects.toMatchObject({
      provider: 'R2',
      code: 'R2_BUCKET_NOT_FOUND',
    });
  });

  it('rechaza endpoints R2 no HTTPS o privados', async () => {
    const verifier = new R2VerifierAdapter({
      createClient: () => ({ send: vi.fn() }),
    });

    await expect(
      verifier.verify({ ...R2_CONFIG, endpoint: 'http://127.0.0.1:9000' }),
    ).rejects.toMatchObject({
      code: 'R2_ENDPOINT_NOT_ALLOWED',
    });
    await expect(
      verifier.verify({ ...R2_CONFIG, endpoint: 'https://169.254.169.254' }),
    ).rejects.toMatchObject({
      code: 'R2_ENDPOINT_NOT_ALLOWED',
    });
    await expect(
      verifier.verify({
        ...R2_CONFIG,
        publicBaseUrl: 'https://account-1.r2.cloudflarestorage.com',
      }),
    ).rejects.toMatchObject({
      code: 'R2_ENDPOINT_NOT_ALLOWED',
    });
  });

  it('pasa un AbortSignal al HeadBucket', async () => {
    const send = vi.fn().mockResolvedValue({});
    const verifier = new R2VerifierAdapter({
      createClient: () => ({ send }),
    });

    await verifier.verify(R2_CONFIG);

    const options = send.mock.calls[0]?.[1] as
      | { readonly abortSignal?: AbortSignal }
      | undefined;
    expect(options?.abortSignal).toBeInstanceOf(AbortSignal);
  });
});
