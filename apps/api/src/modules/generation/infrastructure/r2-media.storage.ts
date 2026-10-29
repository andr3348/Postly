import { S3Client } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Readable, Transform, type TransformCallback } from 'node:stream';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import { AiGenerationUnavailableError } from '../../../shared/errors.js';
import type {
  MediaStorage,
  MediaStreamUploadInput,
  MediaUploadInput,
} from '../domain/ports/media-storage.port.js';

const DOWNLOAD_TIMEOUT_MS = 120_000;
const DEFAULT_MAX_UPLOAD_BYTES = 200 * 1024 * 1024;
const UPLOAD_PART_SIZE = 5 * 1024 * 1024;
const UPLOAD_QUEUE_SIZE = 3;
const CACHE_CONTROL = 'public, max-age=31536000, immutable';
const CONTENT_DISPOSITION = 'inline';

export interface R2Settings {
  readonly accessKeyId: string;
  readonly secretAccessKey: string;
  readonly bucket: string;
  readonly publicBaseUrl: string;
  readonly endpoint: string;
  readonly maxUploadBytes: number;
}

/** Borde mínimo del cliente S3 que usa el adaptador (inyectable en tests). */
export interface S3Sender {
  send(command: unknown): Promise<unknown>;
}

/** Parámetros mínimos que recibe `@aws-sdk/lib-storage` en este adaptador. */
export interface R2UploadParams {
  readonly Bucket: string;
  readonly Key: string;
  readonly Body: Readable;
  readonly ContentType: string;
  readonly CacheControl: string;
  readonly ContentDisposition: string;
  readonly ContentLength?: number;
}

/** Borde mínimo de una subida multipart (inyectable en tests). */
export interface R2Upload {
  done(): Promise<unknown>;
}

export interface R2MediaStorageHooks {
  /** `fetch` inyectable para tests. */
  readonly fetchFn?: typeof fetch;
  /** Fábrica del cliente S3, inyectable para tests. */
  readonly createClient?: (settings: R2Settings) => S3Sender;
  /** Fábrica de la subida multipart, inyectable para tests. */
  readonly createUpload?: (client: S3Sender, params: R2UploadParams) => R2Upload;
}

interface DownloadedMedia {
  readonly body: Readable;
  readonly contentType: string;
  readonly contentLength: number | null;
}

/**
 * Copia la media generada a un bucket compatible con S3 (Cloudflare R2) para
 * que la URL pública del borrador no dependa del proveedor de IA. El bucket
 * debe tener habilitado el acceso público (r2.dev o dominio propio) y
 * `R2_PUBLIC_BASE_URL` apunta a esa base.
 *
 * La descarga y la subida se hacen por streaming: el video nunca se carga
 * completo en memoria. `@aws-sdk/lib-storage` activa multipart automáticamente
 * cuando supera el tamaño de parte configurado.
 */
export class R2MediaStorage implements MediaStorage {
  private readonly logger = new Logger(R2MediaStorage.name);
  private readonly fetchFn: typeof fetch;
  private readonly createClient: (settings: R2Settings) => S3Sender;
  private readonly createUpload: (
    client: S3Sender,
    params: R2UploadParams,
  ) => R2Upload;
  private client: S3Sender | null = null;

  constructor(
    private readonly config: ConfigService,
    hooks: R2MediaStorageHooks = {},
  ) {
    this.fetchFn = hooks.fetchFn ?? fetch;
    this.createClient = hooks.createClient ?? defaultClientFactory;
    this.createUpload = hooks.createUpload ?? defaultUploadFactory;
  }

  /** Falla rápido si R2 no está configurado, sin hacer ninguna llamada de red. */
  assertConfigured(): void {
    this.readSettings();
  }

  async uploadFromUrl(input: MediaUploadInput): Promise<string> {
    const settings = this.readSettings();
    const key = normalizeKey(input.key);
    const downloaded = await this.download(
      input.sourceUrl,
      input.contentType,
      settings.maxUploadBytes,
    );

    return this.uploadBody(
      settings,
      key,
      downloaded.body,
      downloaded.contentType,
      downloaded.contentLength,
    );
  }

  async uploadFromStream(input: MediaStreamUploadInput): Promise<string> {
    const settings = this.readSettings();
    const key = normalizeKey(input.key);
    if (
      input.contentLength !== undefined &&
      input.contentLength > settings.maxUploadBytes
    ) {
      throw uploadTooLarge(settings.maxUploadBytes);
    }

    return this.uploadBody(
      settings,
      key,
      input.body,
      input.contentType,
      input.contentLength ?? null,
    );
  }

  private async uploadBody(
    settings: R2Settings,
    key: string,
    sourceBody: Readable,
    contentType: string,
    contentLength: number | null,
  ): Promise<string> {
    const limiter = new ByteLimitTransform(settings.maxUploadBytes);
    const body = sourceBody.pipe(limiter);
    const uploadStartedAt = Date.now();

    this.logger.log(
      `R2 subida key=${key} bytes=${formatOptionalBytes(
        contentLength,
      )} contentType=${contentType}`,
    );

    try {
      const upload = this.createUpload(this.clientFor(settings), {
        Bucket: settings.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: CACHE_CONTROL,
        ContentDisposition: CONTENT_DISPOSITION,
        ...(contentLength === null ? {} : { ContentLength: contentLength }),
      });
      await upload.done();
    } catch (error) {
      throw this.mapUploadError(
        error,
        key,
        limiter.totalBytes,
        Date.now() - uploadStartedAt,
        settings.maxUploadBytes,
      );
    }

    const durationMs = Date.now() - uploadStartedAt;
    this.logger.log(
      `R2 subida completada key=${key} bytes=${limiter.totalBytes} durationMs=${durationMs}`,
    );

    return `${settings.publicBaseUrl}/${key}`;
  }

  private async download(
    sourceUrl: string,
    fallbackContentType: string,
    maxUploadBytes: number,
  ): Promise<DownloadedMedia> {
    let response: Response;
    try {
      response = await this.fetchFn(sourceUrl, {
        signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
      });
    } catch (error) {
      this.logger.error(
        `R2 no pudo descargar la media: ${describeError(error)}`,
      );
      throw mediaDownloadFailed();
    }

    if (!response.ok) {
      this.logger.error(
        `R2 la descarga de media respondió HTTP ${response.status}`,
      );
      await response.body?.cancel().catch(() => undefined);
      throw mediaDownloadFailed();
    }

    const webBody = response.body;
    if (webBody === null) {
      this.logger.error('R2 la descarga de media no trajo body');
      throw mediaDownloadFailed();
    }

    const contentLength = parseContentLength(
      response.headers.get('content-length'),
    );
    if (contentLength !== null && contentLength > maxUploadBytes) {
      this.logger.error(
        `R2 la media excede el límite bytes=${contentLength} maxBytes=${maxUploadBytes}`,
      );
      await webBody.cancel().catch(() => undefined);
      throw uploadTooLarge(maxUploadBytes);
    }

    const header = response.headers
      .get('content-type')
      ?.split(';')[0]
      ?.trim()
      .toLowerCase();

    return {
      body: Readable.fromWeb(
        webBody as unknown as NodeReadableStream<Uint8Array>,
      ),
      contentType: normalizeContentType(header, fallbackContentType),
      contentLength,
    };
  }

  private readSettings(): R2Settings {
    const accountId = this.config.get<string>('R2_ACCOUNT_ID')?.trim();
    const accessKeyId = this.config.get<string>('R2_ACCESS_KEY_ID')?.trim();
    const secretAccessKey = this.config
      .get<string>('R2_SECRET_ACCESS_KEY')
      ?.trim();
    const bucket = this.config.get<string>('R2_BUCKET')?.trim();
    const publicBaseUrl = this.config
      .get<string>('R2_PUBLIC_BASE_URL')
      ?.trim()
      .replace(/\/+$/, '');
    const endpoint = resolveEndpoint(
      this.config.get<string>('R2_ENDPOINT'),
      accountId,
    );
    const maxUploadBytes = this.readMaxUploadBytes();

    if (
      !accessKeyId ||
      !secretAccessKey ||
      !bucket ||
      !publicBaseUrl ||
      !endpoint
    ) {
      throw this.configurationError('faltan variables R2_* obligatorias');
    }
    if (!isHttpUrl(endpoint)) {
      throw this.configurationError('R2_ENDPOINT no es una URL http(s) válida');
    }
    if (!isHttpUrl(publicBaseUrl)) {
      throw this.configurationError(
        'R2_PUBLIC_BASE_URL no es una URL http(s) válida',
      );
    }
    if (isPrivateR2Endpoint(publicBaseUrl)) {
      throw this.configurationError(
        'R2_PUBLIC_BASE_URL apunta al endpoint S3 privado; usa la URL pública r2.dev o un dominio propio',
      );
    }

    return {
      accessKeyId,
      secretAccessKey,
      bucket,
      publicBaseUrl,
      endpoint,
      maxUploadBytes,
    };
  }

  private readMaxUploadBytes(): number {
    const raw = this.config.get<string>('R2_MAX_UPLOAD_BYTES')?.trim();
    if (raw === undefined || raw === '') {
      return DEFAULT_MAX_UPLOAD_BYTES;
    }

    const parsed = Number(raw);
    if (!Number.isSafeInteger(parsed) || parsed <= 0) {
      throw this.configurationError(
        'R2_MAX_UPLOAD_BYTES debe ser un entero positivo',
      );
    }
    return parsed;
  }

  private configurationError(reason: string): AiGenerationUnavailableError {
    this.logger.error(`R2 mal configurado: ${reason}`);
    return new AiGenerationUnavailableError({
      code: 'R2_NOT_CONFIGURED',
      provider: 'R2',
      message:
        'El almacenamiento de media no está configurado. Avisa al administrador.',
      retryable: false,
    });
  }

  private mapUploadError(
    error: unknown,
    key: string,
    bytes: number,
    durationMs: number,
    maxUploadBytes: number,
  ): AiGenerationUnavailableError {
    if (isMediaTooLarge(error)) {
      this.logger.error(
        `R2 subida excede el límite key=${key} bytes=${bytes} maxBytes=${maxUploadBytes} durationMs=${durationMs}`,
      );
      return uploadTooLarge(maxUploadBytes);
    }

    const status = httpStatusOf(error);
    const code = errorCodeOf(error);
    this.logger.error(
      `R2 subida fallida key=${key} bytes=${bytes} durationMs=${durationMs} status=${
        status ?? 'sin-http'
      } code=${code ?? 'desconocido'}`,
    );

    if (status === 401 || status === 403) {
      return new AiGenerationUnavailableError({
        code: 'R2_AUTH_FAILED',
        provider: 'R2',
        message:
          'Las credenciales del almacenamiento de media no son válidas. Avisa al administrador.',
        retryable: false,
      });
    }
    if (status === 404) {
      return new AiGenerationUnavailableError({
        code: 'R2_BUCKET_NOT_FOUND',
        provider: 'R2',
        message:
          'El bucket de media no existe o el endpoint configurado no es correcto. Avisa al administrador.',
        retryable: false,
      });
    }

    return new AiGenerationUnavailableError({
      code: 'R2_UPLOAD_FAILED',
      provider: 'R2',
      message: 'No se pudo guardar la media generada. Vuelve a intentarlo.',
      retryable:
        status === null ||
        status === 408 ||
        status === 429 ||
        status >= 500,
    });
  }

  private clientFor(settings: R2Settings): S3Sender {
    this.client ??= this.createClient(settings);
    return this.client;
  }
}

/** Transforma el stream y corta la subida si supera el límite configurado. */
class ByteLimitTransform extends Transform {
  private bytes = 0;

  constructor(private readonly maxBytes: number) {
    super();
  }

  get totalBytes(): number {
    return this.bytes;
  }

  override _transform(
    chunk: Buffer,
    _encoding: BufferEncoding,
    callback: TransformCallback,
  ): void {
    this.bytes += chunk.byteLength;
    if (this.bytes > this.maxBytes) {
      callback(new MediaTooLargeError());
      return;
    }
    callback(null, chunk);
  }
}

class MediaTooLargeError extends Error {
  constructor() {
    super('R2 upload exceeded the configured maximum size');
    this.name = 'MediaTooLargeError';
  }
}

function isMediaTooLarge(error: unknown, depth = 0): boolean {
  if (error instanceof MediaTooLargeError) {
    return true;
  }
  if (depth >= 3 || !(error instanceof Error) || error.cause === undefined) {
    return false;
  }
  return isMediaTooLarge(error.cause, depth + 1);
}

function mediaDownloadFailed(): AiGenerationUnavailableError {
  return new AiGenerationUnavailableError({
    code: 'MEDIA_DOWNLOAD_FAILED',
    provider: 'FAL',
    message: 'No se pudo descargar la media generada. Vuelve a intentarlo.',
    retryable: true,
  });
}

function uploadTooLarge(maxUploadBytes: number): AiGenerationUnavailableError {
  return new AiGenerationUnavailableError({
    code: 'R2_UPLOAD_TOO_LARGE',
    provider: 'R2',
    message: `La media generada supera el tamaño máximo permitido (${formatBytes(
      maxUploadBytes,
    )}).`,
    retryable: false,
    httpStatus: 413,
  });
}

function normalizeKey(key: string): string {
  return key.replace(/^\/+/, '');
}

function resolveEndpoint(
  configuredEndpoint: string | undefined,
  accountId: string | undefined,
): string | null {
  const custom = configuredEndpoint?.trim().replace(/\/+$/, '');
  if (custom !== undefined && custom !== '') {
    return custom;
  }
  if (accountId === undefined || accountId === '') {
    return null;
  }
  return `https://${accountId}.r2.cloudflarestorage.com`;
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * `*.r2.cloudflarestorage.com` es el endpoint S3 autenticado: el navegador no
 * puede leer objetos ahí aunque el upload haya funcionado. La base pública es
 * `<bucket>.<...>.r2.dev` o un dominio propio conectado al bucket.
 */
function isPrivateR2Endpoint(value: string): boolean {
  try {
    const host = new URL(value).hostname.toLowerCase();
    return host.endsWith('.r2.cloudflarestorage.com');
  } catch {
    return false;
  }
}

function parseContentLength(value: string | null): number | null {
  if (value === null) {
    return null;
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    return null;
  }
  return parsed;
}

function normalizeContentType(
  header: string | undefined,
  fallback: string,
): string {
  if (
    header !== undefined &&
    (header.startsWith('image/') || header.startsWith('video/'))
  ) {
    return header;
  }

  const normalizedFallback = fallback.split(';')[0]?.trim().toLowerCase();
  return normalizedFallback !== undefined && normalizedFallback !== ''
    ? normalizedFallback
    : 'application/octet-stream';
}

function formatOptionalBytes(bytes: number | null): string {
  return bytes === null ? 'desconocido' : String(bytes);
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(0)} MB`;
  }
  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${bytes} bytes`;
}

function httpStatusOf(error: unknown): number | null {
  if (typeof error !== 'object' || error === null) {
    return null;
  }
  const record = error as {
    readonly $metadata?: { readonly httpStatusCode?: unknown };
    readonly statusCode?: unknown;
  };
  const status = record.$metadata?.httpStatusCode ?? record.statusCode;
  return typeof status === 'number' && Number.isInteger(status) ? status : null;
}

function errorCodeOf(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) {
    return null;
  }
  const record = error as {
    readonly Code?: unknown;
    readonly name?: unknown;
    readonly code?: unknown;
  };
  for (const candidate of [record.Code, record.name, record.code]) {
    if (typeof candidate === 'string' && candidate !== '') {
      return candidate.slice(0, 80);
    }
  }
  return null;
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.name : 'error inesperado';
}

function defaultClientFactory(settings: R2Settings): S3Sender {
  return new S3Client({
    region: 'auto',
    endpoint: settings.endpoint,
    credentials: {
      accessKeyId: settings.accessKeyId,
      secretAccessKey: settings.secretAccessKey,
    },
    // R2 no implementa todos los checksums flexibles de S3: solo se envían
    // cuando la operación los exige y no se valida la respuesta por defecto.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });
}

function defaultUploadFactory(
  client: S3Sender,
  params: R2UploadParams,
): R2Upload {
  return new Upload({
    client: client as S3Client,
    params,
    partSize: UPLOAD_PART_SIZE,
    queueSize: UPLOAD_QUEUE_SIZE,
    leavePartsOnError: false,
  });
}
