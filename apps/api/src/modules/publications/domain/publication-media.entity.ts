import type { PublicationMediaType, PublicationStatus } from './publication.entity.js';

/**
 * Proyección de lectura de la biblioteca de medios.
 *
 * Solo incluye lo necesario para la galería y para copiar la URL pública. La
 * fuente de verdad es `Publication.modelMedia != null`: no se listan objetos
 * del bucket ni publicaciones manuales.
 */
export interface PublicationMediaItem {
  readonly publicationId: string;
  readonly title: string | null;
  readonly mediaUrl: string;
  readonly mediaType: PublicationMediaType;
  readonly modelMedia: string;
  readonly status: PublicationStatus;
  readonly createdAt: Date;
}

/** Página por offset: `hasMore` evita exponer el total. */
export interface PublicationMediaPage {
  readonly items: PublicationMediaItem[];
  readonly page: number;
  readonly hasMore: boolean;
}
