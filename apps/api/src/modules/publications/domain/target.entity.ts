/**
 * Destino omnicanal de una publicación (entidad hija, sin módulo propio:
 * no tiene endpoints dedicados, vive anidada bajo `/publications/:id/targets`).
 */
import type { PublicationMediaType } from './publication.entity.js';

export type TargetPlatform = 'FACEBOOK' | 'INSTAGRAM' | 'LINKEDIN' | 'TIKTOK';

export type TargetStatus = 'PENDING' | 'SUCCESS' | 'FAILED';

/** Cómo se publica el contenido en un canal: feed normal o Reel vertical. */
export type TargetFormat = 'FEED' | 'REEL';

/** Etapa de n8n donde ocurrió el fallo. */
export type FailureStage = 'MEDIA_PREPARATION' | 'PUBLISH';

/**
 * Familia del fallo. `UNKNOWN_OUTCOME` es el caso peligroso: la llamada pudo
 * haberse aplicado en la red social y reintentar duplicaría el post.
 */
export type FailureKind =
  | 'AUTH'
  | 'PERMISSION'
  | 'RATE_LIMIT'
  | 'TRANSIENT'
  | 'MEDIA'
  | 'CONTENT'
  | 'ACCOUNT'
  | 'PROVIDER_REJECTED'
  | 'UNKNOWN_OUTCOME'
  | 'UNKNOWN';

/** Explicación persistida de un fallo, lista para mostrarse en el dashboard. */
export interface TargetFailure {
  readonly kind: FailureKind;
  readonly stage: FailureStage;
  readonly retryable: boolean;
  readonly requiresAction: boolean;
  readonly code: number | null;
  readonly subcode: number | null;
  readonly httpStatus: number | null;
  readonly type: string | null;
  readonly isTransient: boolean | null;
  readonly message: string;
  readonly action: string;
  readonly providerMessage: string | null;
  readonly traceId: string | null;
  readonly retryAfterSeconds: number | null;
}

export interface PublicationTarget {
  readonly id: string;
  readonly publicationId: string;
  readonly platform: TargetPlatform;
  readonly format: TargetFormat;
  readonly status: TargetStatus;
  readonly externalPostId: string | null;
  readonly externalPostUrl: string | null;
  readonly errorMessage: string | null;
  readonly failure: TargetFailure | null;
  readonly retryCount: number;
  readonly publishedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/** Solo Facebook e Instagram tienen reintento en esta fase. */
export type RetryablePlatform = Extract<TargetPlatform, 'FACEBOOK' | 'INSTAGRAM'>;

/** Máximo de reintentos manuales por destino. */
export const MAX_TARGET_RETRIES = 3;

export function isRetryablePlatform(platform: TargetPlatform): platform is RetryablePlatform {
  return platform === 'FACEBOOK' || platform === 'INSTAGRAM';
}

/** Plataformas donde el formato Reel está soportado por el flujo actual. */
export function isReelPlatform(platform: TargetPlatform): boolean {
  return platform === 'FACEBOOK' || platform === 'INSTAGRAM';
}

/**
 * Formato por defecto al adjuntar un canal: los videos de Facebook/Instagram
 * se publican como Reel salvo que el cliente pida Feed explícitamente.
 */
export function defaultTargetFormat(
  mediaType: PublicationMediaType,
  platform: TargetPlatform,
): TargetFormat {
  return mediaType === 'VIDEO' && isReelPlatform(platform) ? 'REEL' : 'FEED';
}

/** FEED siempre es válido; REEL exige video y una plataforma soportada. */
export function isTargetFormatValid(
  mediaType: PublicationMediaType,
  platform: TargetPlatform,
  format: TargetFormat,
): boolean {
  return format === 'FEED' || (mediaType === 'VIDEO' && isReelPlatform(platform));
}

/** Hosts públicos de cada red: el permalink reportado debe vivir ahí. */
const PLATFORM_POST_HOSTS: Record<TargetPlatform, readonly string[]> = {
  FACEBOOK: ['facebook.com'],
  INSTAGRAM: ['instagram.com'],
  LINKEDIN: ['linkedin.com'],
  TIKTOK: ['tiktok.com'],
};

/**
 * ¿La URL reportada por n8n es un permalink HTTPS de la red del canal?
 * Exige host de la plataforma (o subdominio) y pathname más allá de la raíz:
 * el dashboard enlaza a esa URL desde el navegador del usuario.
 */
export function isExternalPostUrlForPlatform(
  platform: TargetPlatform,
  rawUrl: string,
): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  if (url.pathname === '' || url.pathname === '/') return false;
  return PLATFORM_POST_HOSTS[platform].some(
    (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
  );
}
