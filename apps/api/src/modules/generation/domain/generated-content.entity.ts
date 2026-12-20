/** Modos de generación: Ideas para el panel, COPY interno del Agente y BRIEF (prompt de texto refinado para una idea elegida). */
export type GenerationMode = 'IDEAS' | 'COPY' | 'BRIEF';

export type GenerationPlatform =
  'FACEBOOK' | 'INSTAGRAM' | 'LINKEDIN' | 'TIKTOK';

export type GenerationFormat = 'FEED' | 'REEL';

export type GenerationMediaType = 'IMAGE' | 'VIDEO';

/** Relación de aspecto soportada por el paso de media. */
export type GenerationAspectRatio = '16:9' | '9:16' | '1:1';

/** Fuente de media recomendada por el estratega: generada con IA o real (subida manual). */
export type MediaSource = 'AI' | 'REAL';

export interface GenerationIdea {
  readonly title: string;
  readonly angle: string;
  /** Dirección del texto: mensaje, frase de apertura, estructura y CTA. */
  readonly textPlan: string;
  /** Concepto visual: qué se ve, composición y encuadre. */
  readonly mediaPlan: string;
  readonly mediaSource: MediaSource;
  /** Por qué esa fuente para esta pieza. */
  readonly mediaRationale: string;
  /** Objetivo: qué se pretende lograr con la pieza. */
  readonly objective: string;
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
  /** Respuesta conversacional que acompaña a las ideas (modo IDEAS). */
  readonly reply?: string;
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
  /** Cambios pedidos por el usuario sobre variantes previas (modo COPY). */
  readonly feedback?: string;
  /**
   * Variantes de copy que el usuario ya vio (modo COPY). Con `feedback` se
   * corrigen; sin `feedback` se piden alternativas distintas.
   */
  readonly previousVariants?: readonly GenerationVariant[];
  /** Assets reales de la marca (subidas manuales); guía `mediaSource` en IDEAS. */
  readonly realAssetsCount?: number;
}

/** Resultado ya validado que consume el controller. */
export interface GenerateTextResult {
  readonly model: string;
  /** Proveedor real que respondió (`GEMINI` u `OPENAI_COMPATIBLE`). */
  readonly provider?: 'GEMINI' | 'OPENAI_COMPATIBLE';
  readonly tokensUsed: number | null;
  readonly ideas: GenerationIdea[];
  readonly variants: GenerationVariant[];
  /** Solo presente en modo BRIEF: prompt de texto refinado para la idea elegida. */
  readonly brief?: string;
  /** Solo presente en modo IDEAS: respuesta conversacional que presenta las ideas. */
  readonly reply?: string;
}
