import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  AI_CONFIG_RESOLVER,
  type AiConfigResolver,
} from '../../ai-settings/domain/ports/ai-config.resolver.js';
import {
  AiGenerationError,
  AiGenerationRejectedError,
} from '../../../shared/errors.js';
import type {
  LlmTextGenerator,
  LlmTextGeneratorInput,
  LlmTextGeneratorResult,
} from '../domain/ports/llm-text-generator.port.js';
import { GeminiTextGenerator } from './gemini-text.generator.js';
import { OpenAiCompatibleTextGenerator } from './openai-compatible-text.generator.js';

/**
 * Cadena de texto: Gemini principal → Gemini de respaldo (dentro de
 * `GeminiTextGenerator`) → proveedor compatible con OpenAI.
 *
 * El respaldo solo se intenta ante fallos operativos (cuota, saturación,
 * timeout, red, respuesta inválida o credenciales/modelo mal configurados).
 * La validación del contrato se ejecuta aquí para que un 200 con JSON
 * inválido o incompleto también pase al siguiente proveedor; antes se
 * validaba después de la cadena y el 502 ya no tenía respaldo.
 * Un rechazo explícito del modelo (seguridad o fuera de alcance) NO se
 * reintenta con otro proveedor: sería evadir una decisión de política.
 */
@Injectable()
export class FallbackTextGenerator implements LlmTextGenerator {
  private readonly logger = new Logger(FallbackTextGenerator.name);

  constructor(
    private readonly gemini: GeminiTextGenerator,
    private readonly openAiCompatible: OpenAiCompatibleTextGenerator,
    @Inject(AI_CONFIG_RESOLVER) private readonly resolver: AiConfigResolver,
  ) {}

  async generate(
    input: LlmTextGeneratorInput,
  ): Promise<LlmTextGeneratorResult> {
    try {
      const result = await this.gemini.generate(input);
      input.validate?.(result);
      return result;
    } catch (error) {
      if (!shouldTryOpenAiCompatible(error)) {
        throw error;
      }
      const config = await this.resolver.resolveOpenAiCompatible(
        input.brandId ?? null,
      );
      if (config === null) {
        throw error;
      }

      this.logger.warn(
        `Gemini falló (${describeError(error)}); usando el proveedor compatible con OpenAI (${config.models[0]}).`,
      );
      try {
        const result = await this.openAiCompatible.generate(config, input);
        input.validate?.(result);
        return result;
      } catch (fallbackError) {
        this.logger.error(
          `El proveedor compatible con OpenAI también falló (${describeError(fallbackError)}).`,
        );
        throw fallbackError;
      }
    }
  }
}

function shouldTryOpenAiCompatible(error: unknown): boolean {
  if (error instanceof AiGenerationRejectedError) {
    return false;
  }
  return error instanceof AiGenerationError;
}

function describeError(error: unknown): string {
  if (error instanceof AiGenerationError) {
    return `${error.code}${error.model === null ? '' : ` (${error.model})`}`;
  }
  return 'error inesperado';
}
