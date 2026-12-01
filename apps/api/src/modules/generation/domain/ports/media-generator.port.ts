import type {
  GenerationAspectRatio,
  GenerationMediaType,
} from '../generated-content.entity.js';

/** Entrada puramente de dominio para el generador de media. */
export interface MediaGenerationInput {
  /** Marca activa; determina qué credenciales/modelos usar. */
  readonly brandId?: string | null;
  readonly prompt: string;
  readonly mediaType: GenerationMediaType;
  /** Relación de aspecto esperada por la red (`9:16` Reel, `1:1` Feed). */
  readonly aspectRatio: GenerationAspectRatio;
  /** Duración del video en segundos (solo video). */
  readonly duration?: number;
  /** Indicaciones de lo que el modelo debe evitar (solo video). */
  readonly negativePrompt?: string;
}

export interface GeneratedMedia {
  /** URL del proveedor; el almacenamiento propio la descarga después. */
  readonly url: string;
  /** Id real del proveedor (se audita como `modelMedia`). */
  readonly model: string;
  readonly contentType: string;
}

/**
 * Puerto de generación de media (imagen o video). El caso de uso del agente
 * no conoce fal.ai: solo pide una media y recibe dónde encontrarla.
 */
export interface MediaGenerator {
  generate(input: MediaGenerationInput): Promise<GeneratedMedia>;
}

export const MEDIA_GENERATOR: unique symbol = Symbol('MediaGenerator');
