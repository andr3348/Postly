import type { GenerationMode } from '../generated-content.entity.js';

/**
 * Tareas de texto que comparten el adaptador Gemini. `INSIGHTS` no es un modo
 * del formulario: es una interpretación estructurada de Analytics.
 */
export type LlmTextTask = GenerationMode | 'INSIGHTS';

/**
 * Entrada mínima del puerto. El adaptador no conoce marcas ni HTTP:
 * recibe prompts ya armados y devuelve texto + metadatos.
 */
export interface LlmTextGeneratorInput {
  /** Marca activa; determina qué credenciales/modelos usar. */
  readonly brandId?: string | null;
  readonly systemPrompt: string;
  readonly userPrompt: string;
  readonly mode: LlmTextTask;
}

export interface LlmTextGeneratorResult {
  readonly model: string;
  readonly text: string;
  readonly tokensUsed: number | null;
}

export interface LlmTextGenerator {
  generate(input: LlmTextGeneratorInput): Promise<LlmTextGeneratorResult>;
}

export const LLM_TEXT_GENERATOR: unique symbol = Symbol('LlmTextGenerator');
