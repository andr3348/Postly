/** Modos de generación: Ideas para el panel, COPY interno del Agente y BRIEF (prompt de texto refinado para una idea elegida). */
export type GenerationMode = 'IDEAS' | 'COPY' | 'BRIEF';

export type GenerationPlatform =
  'FACEBOOK' | 'INSTAGRAM' | 'LINKEDIN' | 'TIKTOK';

export type GenerationFormat = 'FEED' | 'REEL';

export type GenerationMediaType = 'IMAGE' | 'VIDEO';

export interface GenerationIdea {
  readonly title: string;
  readonly angle: string;
  readonly hook: string;
  readonly whyItWorks: string;
  readonly suggestedFormat: string;
}

export interface GenerationVariant {
  readonly title: string;
  readonly copy: string;
  readonly hashtags: string[];
  readonly cta: string;
  readonly mediaPrompt: string;
  readonly altText: string;
}

/** Contenido ya parseado; el modo decide cuál de los campos viene. */
export interface GeneratedContent {
  readonly ideas?: GenerationIdea[];
  readonly variants?: GenerationVariant[];
  readonly brief?: string;
}

/** Un turno previo del chat de ideas (memoria de sesión, no persistida). */
export interface GenerationHistoryItem {
  readonly role: 'user' | 'assistant';
  readonly content: string;
}

/** Entrada puramente de dominio para el caso de uso de texto. */
export interface GenerateTextInput {
  readonly brandId: string;
  readonly mode: GenerationMode;
  readonly prompt?: string;
  readonly platform?: GenerationPlatform;
  readonly format?: GenerationFormat;
  readonly mediaType?: GenerationMediaType;
  readonly excludeIdeas?: readonly string[];
  /** Plantilla de prompt opcional que guía texto y media. */
  readonly templateId?: string;
  /** Historial del chat de ideas (volátil, lo envía el frontend). */
  readonly history?: readonly GenerationHistoryItem[];
}

/** Resultado ya validado que consume el controller. */
export interface GenerateTextResult {
  readonly model: string;
  readonly tokensUsed: number | null;
  readonly ideas: GenerationIdea[];
  readonly variants: GenerationVariant[];
  /** Solo presente en modo BRIEF: prompt de texto refinado para la idea elegida. */
  readonly brief?: string;
}
