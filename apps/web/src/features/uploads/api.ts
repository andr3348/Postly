import { apiJson } from "@/lib/api";

export type MediaUploadKind = "brand-logo" | "publication-media";
export type UploadedMediaType = "IMAGE" | "VIDEO";

export interface UploadedMedia {
  readonly url: string;
  readonly key: string;
  readonly contentType: string;
  readonly mediaType: UploadedMediaType;
}

export const MAX_BRAND_LOGO_BYTES = 5 * 1024 * 1024;
export const MAX_PUBLICATION_IMAGE_BYTES = 25 * 1024 * 1024;
export const MAX_PUBLICATION_VIDEO_BYTES = 100 * 1024 * 1024;

/**
 * Sube un archivo real a R2 a través del API. El endpoint es multipart y el
 * backend valida el contenido por magic bytes antes de persistirlo.
 */
export async function uploadMedia(
  file: File,
  kind: MediaUploadKind,
  brandId?: string,
): Promise<UploadedMedia> {
  const formData = new FormData();
  formData.append("file", file);

  return apiJson<UploadedMedia>("/uploads", {
    method: "POST",
    data: formData,
    // Sin esto el cliente axios hereda application/json y serializa el
    // FormData como JSON; el backend recibe el multipart sin `file`.
    headers: { "Content-Type": "multipart/form-data" },
    params: {
      kind,
      ...(brandId === undefined ? {} : { brandId }),
    },
  });
}
