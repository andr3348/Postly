import type { Readable } from 'node:stream';

/** Entrada puramente de dominio para subir media a almacenamiento propio. */
export interface MediaUploadInput {
  /** Marca activa; determina qué credenciales de R2 usar. */
  readonly brandId?: string | null;
  /** URL de origen (p. ej. fal.ai) que el adaptador descarga. */
  readonly sourceUrl: string;
  /** Content-Type detectado aguas arriba; sirve para nombrar la subida. */
  readonly contentType: string;
  /** Ruta destino dentro del bucket, sin slash inicial. */
  readonly key: string;
}

/** Subida desde un archivo temporal o cualquier stream local. */
export interface MediaStreamUploadInput {
  /** Marca activa; determina qué credenciales de R2 usar. */
  readonly brandId?: string | null;
  readonly body: Readable;
  readonly contentType: string;
  readonly contentLength?: number;
  readonly key: string;
}

/**
 * Puerto de almacenamiento propio de la media (R2/S3). Copiar la media evita
 * depender de la retención o del hosting del proveedor de IA.
 */
export interface MediaStorage {
  /**
   * Valida la configuración sin llamar a la red. El modo agente lo ejecuta
   * antes de Gemini/fal para no cobrar generación si el storage está mal.
   */
  assertConfigured(brandId?: string | null): Promise<void>;
  /** Sube el objeto y devuelve la URL pública final. */
  uploadFromUrl(input: MediaUploadInput): Promise<string>;
  /** Sube un archivo local (logo, media manual) y devuelve la URL pública. */
  uploadFromStream(input: MediaStreamUploadInput): Promise<string>;
}

export const MEDIA_STORAGE: unique symbol = Symbol('MediaStorage');
