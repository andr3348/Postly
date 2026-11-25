import { Readable } from 'node:stream';
import {
  R2MediaStorage,
  type R2Settings,
  type R2UploadParams,
  type S3Sender,
} from '../../../../src/modules/generation/infrastructure/r2-media.storage.js';
import type { AiConfigResolver } from '../../../../src/modules/ai-settings/domain/ports/ai-config.resolver.js';

function config(values: Record<string, string | undefined>): AiConfigResolver {
  return {
    resolveGemini: async () => null,
    resolveOpenAiCompatible: async () => null,
    resolveFal: async () => null,
    resolveR2: async () => {
      const accessKeyId = values['R2_ACCESS_KEY_ID'];
      const secretAccessKey = values['R2_SECRET_ACCESS_KEY'];
      const bucket = values['R2_BUCKET'];
      const publicBaseUrl = values['R2_PUBLIC_BASE_URL']?.replace(/\/+$/, '');
      const accountId = values['R2_ACCOUNT_ID'] ?? null;
      const endpoint =
        values['R2_ENDPOINT']?.replace(/\/+$/, '') ??
        (accountId === null
          ? undefined
          : `https://${accountId}.r2.cloudflarestorage.com`);
      if (
        accessKeyId === undefined ||
        secretAccessKey === undefined ||
        bucket === undefined ||
        publicBaseUrl === undefined ||
        endpoint === undefined
      ) {
        return null;
      }
      return {
        accountId,
        accessKeyId,
        secretAccessKey,
        bucket,
        publicBaseUrl,
        endpoint,
        maxUploadBytes: Number(values['R2_MAX_UPLOAD_BYTES'] ?? 200 * 1024 * 1024),
      };
    },
    invalidate: () => {},
  };
}

function fullSettings(
  extra: Record<string, string | undefined> = {},
): Record<string, string | undefined> {
  return {
    R2_ACCOUNT_ID: 'acc-1',
    R2_ACCESS_KEY_ID: 'key-1',
    R2_SECRET_ACCESS_KEY: 'secret-1',
    R2_BUCKET: 'postly',
    R2_PUBLIC_BASE_URL: 'https://cdn.test/',
    ...extra,
  };
}

const upload = {
  sourceUrl: 'https://fal.test/img.png',
  contentType: 'image/jpeg',
  key: 'brands/brand-1/publications/x.png',
};

interface HarnessOptions {
  readonly extraSettings?: Record<string, string | undefined>;
  readonly fetchFn?: typeof fetch;
  readonly uploadError?: unknown;
}

function harness(options: HarnessOptions = {}) {
  const calls: Array<{ client: S3Sender; params: R2UploadParams }> = [];
  const bodies: Buffer[] = [];
  const clients: R2Settings[] = [];
  const fetchFn =
    options.fetchFn ??
    (vi.fn().mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), {
        headers: { 'Content-Type': 'image/png' },
      }),
    ) as unknown as typeof fetch);

  const storage = new R2MediaStorage(
    config(fullSettings(options.extraSettings)),
    {
      fetchFn,
      createClient: (settings) => {
        clients.push(settings);
        return { send: vi.fn() };
      },
      createUpload: (client, params) => {
        calls.push({ client, params });
        return {
          done: async () => {
            bodies.push(await drain(params.Body));
            if (options.uploadError !== undefined) {
              throw options.uploadError;
            }
            return {};
          },
        };
      },
    },
  );

  return { storage, calls, bodies, clients, fetchFn };
}

async function drain(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
  }
  return Buffer.concat(chunks);
}

describe('R2MediaStorage', () => {
  it('valida la configuración sin red ni cliente', async () => {
    const fetchFn = vi.fn();
    const createClient = vi.fn();
    const storage = new R2MediaStorage(config({ R2_BUCKET: 'postly' }), {
      fetchFn: fetchFn as unknown as typeof fetch,
      createClient,
    });

    await expect(storage.assertConfigured()).rejects.toMatchObject({
      code: 'R2_NOT_CONFIGURED',
      provider: 'R2',
      retryable: false,
    });
    expect(fetchFn).not.toHaveBeenCalled();
    expect(createClient).not.toHaveBeenCalled();
  });

  it('rechaza un R2_MAX_UPLOAD_BYTES inválido', async () => {
    const storage = new R2MediaStorage(
      config(fullSettings({ R2_MAX_UPLOAD_BYTES: '0' })),
    );

    await expect(storage.assertConfigured()).rejects.toMatchObject({
      code: 'R2_NOT_CONFIGURED',
      provider: 'R2',
      retryable: false,
    });
  });

  it('rechaza la base pública si apunta al endpoint S3 privado', async () => {
    const storage = new R2MediaStorage(
      config(
        fullSettings({
          R2_PUBLIC_BASE_URL:
            'https://acc-1.r2.cloudflarestorage.com/postly-media',
        }),
      ),
    );

    await expect(storage.assertConfigured()).rejects.toMatchObject({
      code: 'R2_NOT_CONFIGURED',
      provider: 'R2',
      retryable: false,
    });
  });

  it('rechaza endpoints R2 no HTTPS o privados', async () => {
    const httpStorage = new R2MediaStorage(
      config(fullSettings({ R2_ENDPOINT: 'http://127.0.0.1:9000' })),
    );
    await expect(httpStorage.assertConfigured()).rejects.toMatchObject({
      code: 'R2_NOT_CONFIGURED',
      provider: 'R2',
    });

    const privateStorage = new R2MediaStorage(
      config(fullSettings({ R2_ENDPOINT: 'https://169.254.169.254' })),
    );
    await expect(privateStorage.assertConfigured()).rejects.toMatchObject({
      code: 'R2_NOT_CONFIGURED',
      provider: 'R2',
    });
  });

  it('descarga en streaming, sube con cabeceras correctas y devuelve la URL pública', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), {
        headers: {
          'Content-Type': 'image/png',
          'Content-Length': '3',
        },
      }),
    );
    const { storage, calls, bodies } = harness({
      fetchFn: fetchMock as unknown as typeof fetch,
    });

    const url = await storage.uploadFromUrl(upload);

    expect(url).toBe(
      'https://cdn.test/brands/brand-1/publications/x.png',
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.params).toMatchObject({
      Bucket: 'postly',
      Key: 'brands/brand-1/publications/x.png',
      ContentType: 'image/png',
      CacheControl: 'public, max-age=31536000, immutable',
      ContentDisposition: 'inline',
      ContentLength: 3,
    });
    expect(bodies[0]).toEqual(Buffer.from([1, 2, 3]));
  });

  it('sube un stream local sin descargar nada', async () => {
    const { storage, calls, bodies, fetchFn } = harness();

    const url = await storage.uploadFromStream({
      body: Readable.from(Buffer.from([9, 8, 7])),
      contentType: 'image/png',
      contentLength: 3,
      key: '/brands/logos/2026/10/logo.png',
    });

    expect(url).toBe('https://cdn.test/brands/logos/2026/10/logo.png');
    expect(fetchFn).not.toHaveBeenCalled();
    expect(calls[0]?.params).toMatchObject({
      Key: 'brands/logos/2026/10/logo.png',
      ContentType: 'image/png',
      ContentLength: 3,
    });
    expect(bodies[0]).toEqual(Buffer.from([9, 8, 7]));
  });

  it('usa el endpoint global de R2 cuando R2_ENDPOINT está vacío', async () => {
    const { storage, clients } = harness();

    await storage.uploadFromUrl(upload);

    expect(clients[0]?.endpoint).toBe(
      'https://acc-1.r2.cloudflarestorage.com',
    );
  });

  it('permite un endpoint compatible sin R2_ACCOUNT_ID', async () => {
    const { storage, clients } = harness({
      extraSettings: {
        R2_ACCOUNT_ID: undefined,
        R2_ENDPOINT: 'https://eu.r2.test/',
      },
    });

    await storage.uploadFromUrl(upload);

    expect(clients[0]?.endpoint).toBe('https://eu.r2.test');
  });

  it('crea un cliente nuevo cuando rota solo el secretAccessKey', async () => {
    let secret = 'secret-old';
    const resolver: AiConfigResolver = {
      resolveGemini: async () => null,
      resolveOpenAiCompatible: async () => null,
      resolveFal: async () => null,
      resolveR2: async () => ({
        accountId: 'acc-1',
        accessKeyId: 'key-1',
        secretAccessKey: secret,
        bucket: 'postly',
        publicBaseUrl: 'https://cdn.test',
        endpoint: 'https://acc-1.r2.cloudflarestorage.com',
        maxUploadBytes: 1024,
      }),
      invalidate: () => {},
    };
    const createdSecrets: string[] = [];
    const storage = new R2MediaStorage(resolver, {
      createClient: (settings) => {
        createdSecrets.push(settings.secretAccessKey);
        return { send: vi.fn() };
      },
      createUpload: () => ({ done: async () => ({}) }),
    });

    await storage.uploadFromStream({
      brandId: 'brand-1',
      key: 'brands/brand-1/a.txt',
      body: Readable.from(Buffer.from('a')),
      contentType: 'text/plain',
    });
    secret = 'secret-new';
    await storage.uploadFromStream({
      brandId: 'brand-1',
      key: 'brands/brand-1/b.txt',
      body: Readable.from(Buffer.from('b')),
      contentType: 'text/plain',
    });

    expect(createdSecrets).toEqual(['secret-old', 'secret-new']);
  });

  it('cae al contentType de entrada si la respuesta no trae uno útil', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(new Uint8Array([1]), {
        headers: { 'Content-Type': 'application/octet-stream' },
      }),
    );
    const { storage, calls } = harness({
      fetchFn: fetchMock as unknown as typeof fetch,
    });

    await storage.uploadFromUrl(upload);

    expect(calls[0]?.params.ContentType).toBe('image/jpeg');
  });

  it('marca MEDIA_DOWNLOAD_FAILED si la descarga falla', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('boom'));
    const { storage, calls } = harness({
      fetchFn: fetchMock as unknown as typeof fetch,
    });

    await expect(storage.uploadFromUrl(upload)).rejects.toMatchObject({
      code: 'MEDIA_DOWNLOAD_FAILED',
      provider: 'FAL',
      retryable: true,
    });
    expect(calls).toHaveLength(0);
  });

  it('marca MEDIA_DOWNLOAD_FAILED si la descarga responde HTTP no exitoso', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('gone', { status: 404 }));
    const { storage, calls } = harness({
      fetchFn: fetchMock as unknown as typeof fetch,
    });

    await expect(storage.uploadFromUrl(upload)).rejects.toMatchObject({
      code: 'MEDIA_DOWNLOAD_FAILED',
      provider: 'FAL',
      retryable: true,
    });
    expect(calls).toHaveLength(0);
  });

  it('marca R2_AUTH_FAILED sin reintento ante 401/403', async () => {
    const { storage } = harness({
      uploadError: Object.assign(new Error('denied'), {
        name: 'AccessDenied',
        $metadata: { httpStatusCode: 403 },
      }),
    });

    await expect(storage.uploadFromUrl(upload)).rejects.toMatchObject({
      code: 'R2_AUTH_FAILED',
      provider: 'R2',
      retryable: false,
    });
  });

  it('marca R2_BUCKET_NOT_FOUND sin reintento ante 404', async () => {
    const { storage } = harness({
      uploadError: Object.assign(new Error('missing'), {
        name: 'NoSuchBucket',
        $metadata: { httpStatusCode: 404 },
      }),
    });

    await expect(storage.uploadFromUrl(upload)).rejects.toMatchObject({
      code: 'R2_BUCKET_NOT_FOUND',
      provider: 'R2',
      retryable: false,
    });
  });

  it('marca R2_UPLOAD_FAILED reintentable ante 5xx', async () => {
    const { storage } = harness({
      uploadError: Object.assign(new Error('server error'), {
        name: 'InternalError',
        $metadata: { httpStatusCode: 503 },
      }),
    });

    await expect(storage.uploadFromUrl(upload)).rejects.toMatchObject({
      code: 'R2_UPLOAD_FAILED',
      provider: 'R2',
      retryable: true,
    });
  });

  it('marca R2_UPLOAD_FAILED reintentable ante errores de red', async () => {
    const { storage } = harness({
      uploadError: new Error('socket closed'),
    });

    await expect(storage.uploadFromUrl(upload)).rejects.toMatchObject({
      code: 'R2_UPLOAD_FAILED',
      provider: 'R2',
      retryable: true,
    });
  });

  it('corta antes de subir si Content-Length supera el límite', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), {
        headers: {
          'Content-Type': 'image/png',
          'Content-Length': '3',
        },
      }),
    );
    const { storage, calls } = harness({
      extraSettings: { R2_MAX_UPLOAD_BYTES: '2' },
      fetchFn: fetchMock as unknown as typeof fetch,
    });

    await expect(storage.uploadFromUrl(upload)).rejects.toMatchObject({
      code: 'R2_UPLOAD_TOO_LARGE',
      provider: 'R2',
      retryable: false,
      httpStatus: 413,
    });
    expect(calls).toHaveLength(0);
  });

  it('corta el stream si no hay Content-Length y supera el límite', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), {
        headers: { 'Content-Type': 'video/mp4' },
      }),
    );
    const { storage } = harness({
      extraSettings: { R2_MAX_UPLOAD_BYTES: '2' },
      fetchFn: fetchMock as unknown as typeof fetch,
    });

    await expect(storage.uploadFromUrl(upload)).rejects.toMatchObject({
      code: 'R2_UPLOAD_TOO_LARGE',
      provider: 'R2',
      retryable: false,
      httpStatus: 413,
    });
  });
});
