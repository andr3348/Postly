import { apiJson } from "@/lib/api";
import type { Publication } from "@/features/publications/api";

export type AiGenerationPlatform = "FACEBOOK" | "INSTAGRAM" | "LINKEDIN" | "TIKTOK";
export type AiGenerationFormat = "FEED" | "REEL";
export type AiGenerationMediaType = "IMAGE" | "VIDEO";
export type AiGenerationAspectRatio = "16:9" | "9:16" | "1:1";

export type MediaSource = "AI" | "REAL";

export interface GeneratedIdea {
  readonly title: string;
  readonly angle: string;
  readonly textPlan: string;
  readonly mediaPlan: string;
  readonly mediaSource: MediaSource;
  readonly mediaRationale: string;
  readonly objective: string;
  readonly suggestedFormat: string;
}

export interface GeneratedVariant {
  readonly title: string;
  readonly copy: string;
  readonly hashtags: string[];
  readonly cta: string;
  readonly mediaPrompt: string;
  readonly altText: string;
}

export interface GenerationHistoryItem {
  readonly role: "user" | "assistant";
  readonly content: string;
}

export interface GenerateTextPayload {
  readonly brandId: string;
  readonly mode: "IDEAS" | "BRIEF";
  readonly prompt: string;
  readonly platform?: AiGenerationPlatform;
  readonly format?: AiGenerationFormat;
  readonly mediaType?: AiGenerationMediaType;
  readonly excludeIdeas?: string[];
  readonly templateId?: string;
  readonly history?: GenerationHistoryItem[];
}

export interface GenerateTextResponse {
  readonly model: string;
  readonly tokensUsed: number | null;
  readonly ideas: GeneratedIdea[];
  readonly variants: GeneratedVariant[];
  /** Solo presente en modo BRIEF: prompt de texto refinado para la idea elegida. */
  readonly brief?: string;
  /** Solo presente en modo IDEAS: respuesta conversacional que presenta las ideas. */
  readonly reply?: string;
}

export interface GenerateCopyPayload {
  readonly brandId: string;
  readonly prompt?: string;
  readonly platform?: AiGenerationPlatform;
  readonly format?: AiGenerationFormat;
  readonly mediaType?: AiGenerationMediaType;
  readonly templateId?: string;
  /** Cambios pedidos por el usuario sobre las variantes mostradas. */
  readonly feedback?: string;
  /** Variantes ya mostradas: con feedback se corrigen; sin feedback se varían. */
  readonly previousVariants?: GeneratedVariant[];
}

export interface GenerateCopyResponse {
  readonly model: string;
  readonly tokensUsed: number | null;
  readonly variants: GeneratedVariant[];
}

export interface GenerateMediaPayload {
  readonly brandId: string;
  readonly prompt: string;
  readonly mediaType: AiGenerationMediaType;
  readonly format?: AiGenerationFormat;
  /** Solo video: duración en segundos (3–15). */
  readonly duration?: number;
  /** Solo video: relación de aspecto. */
  readonly aspectRatio?: AiGenerationAspectRatio;
  /** Solo video: qué debe evitar el modelo. */
  readonly negativePrompt?: string;
}

export interface GenerateMediaResponse {
  readonly url: string;
  readonly key: string;
  readonly model: string;
  readonly contentType: string;
  readonly mediaType: AiGenerationMediaType;
}

export interface GenerateAgentPayload {
  readonly brandId: string;
  readonly prompt: string;
  readonly platform: AiGenerationPlatform;
  readonly format: AiGenerationFormat;
  readonly mediaType?: AiGenerationMediaType;
}

/** Ideas generadas en el servidor; no persiste nada hasta crear el borrador. */
export function generateText(payload: GenerateTextPayload): Promise<GenerateTextResponse> {
  return apiJson<GenerateTextResponse>("/v1/generations/text", {
    method: "POST",
    data: payload,
  });
}

/** Paso 1: genera solo el texto (variantes) sin persistir nada. */
export function generateCopy(payload: GenerateCopyPayload): Promise<GenerateCopyResponse> {
  return apiJson<GenerateCopyResponse>("/v1/generations/copy", {
    method: "POST",
    data: payload,
  });
}

/** Paso 2: genera la media, la sube a R2 y devuelve la URL pública. */
export function generateMedia(payload: GenerateMediaPayload): Promise<GenerateMediaResponse> {
  return apiJson<GenerateMediaResponse>("/v1/generations/media", {
    method: "POST",
    data: payload,
  });
}

/**
 * Atajo encadenado (API-only): genera texto y media, copia la media a R2 y crea
 * el borrador en el mismo request. La UI usa `generateCopy` + `generateMedia`.
 */
export function generateAgent(payload: GenerateAgentPayload): Promise<Publication> {
  return apiJson<Publication>("/v1/generations/agent", {
    method: "POST",
    data: payload,
  });
}

/** Une copy + hashtags con la misma regla que el backend. */
export function variantToCopy(variant: GeneratedVariant): string {
  const hashtags = variant.hashtags
    .map((tag) => tag.trim())
    .filter((tag) => tag !== "")
    .map((tag) => (tag.startsWith("#") ? tag : `#${tag}`))
    .join(" ");

  return [variant.copy.trim(), hashtags]
    .filter((part) => part !== "")
    .join("\n\n");
}
