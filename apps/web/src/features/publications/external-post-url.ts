import type { PublicationTarget } from "@/features/publications/api";
import type { PublicationPlatform } from "@/features/publications/schemas";

/**
 * Hosts públicos aceptados por plataforma para el enlace a la publicación.
 * Espejo de `isExternalPostUrlForPlatform` del backend: el navegador solo
 * enlaza a la red del canal, nunca a un host arbitrario reportado por n8n.
 */
const PLATFORM_HOSTS: Record<PublicationPlatform, readonly string[]> = {
  FACEBOOK: ["facebook.com"],
  INSTAGRAM: ["instagram.com"],
  LINKEDIN: ["linkedin.com"],
  TIKTOK: ["tiktok.com"],
};

function isUrlForPlatform(platform: PublicationPlatform, rawUrl: string): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  // La raíz del dominio (p. ej. el seed) no es la URL de una publicación.
  if (url.pathname === "" || url.pathname === "/") return false;
  return PLATFORM_HOSTS[platform].some(
    (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
  );
}

/**
 * Deriva el permalink cuando n8n no pudo leerlo, solo si el patrón del
 * `externalPostId` es inequívoco. Instagram no se deriva: un id numérico de
 * medio no se puede convertir en URL pública sin el `permalink` de Graph.
 */
type ExternalPostTarget = Pick<
  PublicationTarget,
  "platform" | "format" | "status" | "externalPostId" | "externalPostUrl"
>;

function deriveFacebookUrl(target: ExternalPostTarget): string | null {
  const id = target.externalPostId;
  if (id === null) return null;
  if (target.format === "REEL" && /^\d+$/.test(id)) {
    return `https://www.facebook.com/reel/${id}`;
  }
  const photo = /^(\d+)_(\d+)$/.exec(id);
  if (photo !== null) {
    return `https://www.facebook.com/${photo[1]}/posts/${photo[2]}`;
  }
  return null;
}

function deriveLinkedInUrl(target: ExternalPostTarget): string | null {
  const id = target.externalPostId;
  if (id === null) return null;
  if (/^urn:li:(share|activity):\d+$/.test(id)) {
    return `https://www.linkedin.com/feed/update/${id}`;
  }
  return null;
}

/**
 * URL pública del post ya publicado en la red, o `null` si aún no existe un
 * enlace verificable (canal pendiente/fallido, o éxito sin permalink
 * derivable). La UI muestra el botón «Ver en …» solo cuando no es `null`.
 */
export function resolveExternalPostUrl(target: ExternalPostTarget): string | null {
  if (target.status !== "SUCCESS") return null;

  const reported = target.externalPostUrl?.trim() ?? "";
  if (reported !== "" && isUrlForPlatform(target.platform, reported)) {
    return reported;
  }

  if (target.platform === "FACEBOOK") return deriveFacebookUrl(target);
  if (target.platform === "LINKEDIN") return deriveLinkedInUrl(target);
  return null;
}
