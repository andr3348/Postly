import type { GenerationMode } from '../generated-content.entity.js';

/**
 * Tareas de texto que comparten el adaptador Gemini. `INSIGHTS` no es un modo
 * del formulario: es una interpretación estructurada de Analytics.
 */
export type LlmTextTask = GenerationMode | 'INSIGHTS';

/** Proveedor de texto que produjo la respuesta (para errores y auditoría). */
export type LlmTextProvider = 'GEMINI' | 'OPENAI_COMPATIBLE';

/**
 * Valida el texto estructurado que devolvió un proveedor. La cadena de
 * respaldo la usa para reintentar con el siguiente proveedor cuando el
 * anterior respondió 200 pero con JSON inválido o incompleto.
 */
export type LlmTextResponseValidator = (result: LlmTextGeneratorResult) => void;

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
  /**
   * Validación opcional del contrato de la tarea. Si lanza un error de
   * respuesta inválida, la cadena intenta el siguiente proveedor.
   */
  readonly validate?: LlmTextResponseValidator;
}

export interface LlmTextGeneratorResult {
  readonly model: string;
  readonly text: string;
  readonly tokensUsed: number | null;
  /** Opcional por compatibilidad; los adaptadores nuevos siempre lo envían. */
  readonly provider?: LlmTextProvider;
}

export interface LlmTextGenerator {
  generate(input: LlmTextGeneratorInput): Promise<LlmTextGeneratorResult>;
}

export const LLM_TEXT_GENERATOR: unique symbol = Symbol('LlmTextGenerator');
