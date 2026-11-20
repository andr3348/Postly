"use client";

import type {
  AiGenerationFormat,
  AiGenerationMediaType,
  AiGenerationPlatform,
} from "@/features/ai/api";

/**
 * Handoff de un solo uso entre `/dashboard/ideas` y
 * `/dashboard/publications/new`. Vive en `sessionStorage` (por pestaña):
 * evita URLs gigantes, no deja prefill rancio y se olvida al cerrar.
 */
export interface IdeaHandoff {
  readonly brandId: string;
  /** Brief refinado por la IA para la idea elegida. */
  readonly brief: string;
  readonly templateId: string;
  readonly platform: AiGenerationPlatform | "";
  readonly format: AiGenerationFormat | "";
  readonly mediaType: AiGenerationMediaType | "";
  /** Instante (ms) en que empezó el chat, para medir idea → borrador. */
  readonly chatStartedAt: number;
}

const STORAGE_KEY = "postly:idea-handoff";

function isPlatform(value: unknown): value is AiGenerationPlatform {
  return (
    value === "FACEBOOK" ||
    value === "INSTAGRAM" ||
    value === "LINKEDIN" ||
    value === "TIKTOK"
  );
}

function isFormat(value: unknown): value is AiGenerationFormat {
  return value === "FEED" || value === "REEL";
}

function isMediaType(value: unknown): value is AiGenerationMediaType {
  return value === "IMAGE" || value === "VIDEO";
}

export function saveIdeaHandoff(handoff: IdeaHandoff): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(handoff));
  } catch {
    // Sin almacenamiento disponible: la redirección sigue, sin prefill.
  }
}

/** Lee y consume el handoff (lo borra para no reutilizarlo). */
export function consumeIdeaHandoff(): IdeaHandoff | null {
  if (typeof window === "undefined") return null;
  let raw: string | null = null;
  try {
    raw = window.sessionStorage.getItem(STORAGE_KEY);
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    return null;
  }
  if (raw === null || raw === "") return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const record = parsed as Record<string, unknown>;
  if (typeof record.brandId !== "string" || record.brandId === "") return null;
  if (typeof record.brief !== "string" || record.brief.trim() === "") return null;

  return {
    brandId: record.brandId,
    brief: record.brief,
    templateId: typeof record.templateId === "string" ? record.templateId : "",
    platform: isPlatform(record.platform) ? record.platform : "",
    format: isFormat(record.format) ? record.format : "",
    mediaType: isMediaType(record.mediaType) ? record.mediaType : "",
    chatStartedAt:
      typeof record.chatStartedAt === "number" &&
      Number.isFinite(record.chatStartedAt)
        ? record.chatStartedAt
        : Date.now(),
  };
}
