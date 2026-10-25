import { apiJson } from "@/lib/api";
import type {
  PublicationMedia,
  PublicationStatus,
} from "@/features/publications/schemas";

/**
 * Capa API de la biblioteca de medios.
 *
 * Espeja `GET /publications/media`: solo devuelve publicaciones con
 * `modelMedia` (media generada por fal), de la más reciente a la más antigua.
 * Esta vista es de solo lectura: no hay endpoints de subida, borrado ni
 * reutilización.
 */
export const LIBRARY_PAGE_SIZE = 24;

export interface LibraryMediaItem {
  readonly publicationId: string;
  readonly title: string | null;
  readonly mediaUrl: string;
  readonly mediaType: PublicationMedia;
  readonly modelMedia: string;
  readonly status: PublicationStatus;
  readonly createdAt: string;
}

export interface LibraryMediaPage {
  readonly items: LibraryMediaItem[];
  readonly page: number;
  readonly hasMore: boolean;
}

export async function listLibraryMedia(filters: {
  readonly brandId: string;
  readonly mediaType: PublicationMedia | null;
  readonly page: number;
}): Promise<LibraryMediaPage> {
  return apiJson<LibraryMediaPage>("/publications/media", {
    params: {
      brandId: filters.brandId,
      ...(filters.mediaType !== null ? { mediaType: filters.mediaType } : {}),
      page: filters.page,
      limit: LIBRARY_PAGE_SIZE,
    },
  });
}
