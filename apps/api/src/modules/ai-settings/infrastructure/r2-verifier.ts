import { HeadBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { AiSettingsVerificationError } from '../../../shared/errors.js';
import {
  isR2PrivateEndpoint,
  isSafePublicHttpsUrl,
} from '../../../shared/network-safety.js';
import type { R2Config } from '../domain/ports/ai-config.resolver.js';
import type {
  ProviderVerifyResult,
  R2Verifier,
  R2VerifierInput,
} from '../domain/ports/ai-provider-verifier.js';

const R2_VERIFY_TIMEOUT_MS = 10_000;

interface S3Sender {
  send(
    command: unknown,
    options?: { readonly abortSignal?: AbortSignal },
  ): Promise<unknown>;
}

export interface R2VerifierHooks {
  readonly createClient?: (config: R2Config) => S3Sender;
}

/**
 * Comprueba credenciales y acceso al bucket con `HeadBucket` (solo lectura).
 * No sube ni descarga objetos.
 */
export class R2VerifierAdapter implements R2Verifier {
  private readonly createClient: (config: R2Config) => S3Sender;

  constructor(hooks: R2VerifierHooks = {}) {
    this.createClient = hooks.createClient ?? defaultClientFactory;
  }

  async verify(input: R2VerifierInput): Promise<ProviderVerifyResult> {
    if (!isSafePublicHttpsUrl(input.endpoint)) {
      throw new AiSettingsVerificationError(
        'R2',
        'R2_ENDPOINT_NOT_ALLOWED',
        'El endpoint de R2 debe ser una URL HTTPS pública, sin IPs privadas ni puertos distintos de 443.',
      );
    }
    if (
      !isSafePublicHttpsUrl(input.publicBaseUrl) ||
      isR2PrivateEndpoint(input.publicBaseUrl)
    ) {
      throw new AiSettingsVerificationError(
        'R2',
        'R2_ENDPOINT_NOT_ALLOWED',
        'La URL pública de R2 debe ser HTTPS y no puede apuntar al endpoint S3 privado.',
      );
    }

    try {
      await this.createClient(input).send(
        new HeadBucketCommand({ Bucket: input.bucket }),
        { abortSignal: AbortSignal.timeout(R2_VERIFY_TIMEOUT_MS) },
      );
      return { detail: input.bucket };
    } catch (error) {
      throw mapR2Error(error);
    }
  }
}

function defaultClientFactory(config: R2Config): S3Sender {
  return new S3Client({
    region: 'auto',
    endpoint: config.endpoint,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });
}

function mapR2Error(error: unknown): AiSettingsVerificationError {
  const status = readHttpStatus(error);
  const name = error instanceof Error ? error.name : '';

  if (status === 401 || name === 'InvalidAccessKeyId') {
    return new AiSettingsVerificationError(
      'R2',
      'R2_AUTH_FAILED',
      'R2 rechazó el access key ID o el secret access key.',
    );
  }
  if (status === 403 || name === 'AccessDenied' || name === 'SignatureDoesNotMatch') {
    return new AiSettingsVerificationError(
      'R2',
      'R2_AUTH_FAILED',
      'R2 rechazó las credenciales o la clave no tiene acceso al bucket.',
    );
  }
  if (status === 404 || name === 'NotFound' || name === 'NoSuchBucket') {
    return new AiSettingsVerificationError(
      'R2',
      'R2_BUCKET_NOT_FOUND',
      'El bucket no existe en el endpoint indicado.',
    );
  }
  return new AiSettingsVerificationError(
    'R2',
    'R2_UNREACHABLE',
    'No pudimos validar el bucket en R2. Revisa el endpoint, la cuenta y la conexión.',
    503,
  );
}

function readHttpStatus(error: unknown): number | null {
  if (typeof error !== 'object' || error === null) {
    return null;
  }
  const metadata = (error as { $metadata?: { httpStatusCode?: unknown } })
    .$metadata;
  return typeof metadata?.httpStatusCode === 'number'
    ? metadata.httpStatusCode
    : null;
}
