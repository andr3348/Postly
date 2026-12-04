import type {
  AiConfigResolver,
  OpenAiCompatibleConfig,
} from '../../../../src/modules/ai-settings/domain/ports/ai-config.resolver.js';
import type {
  LlmTextGeneratorInput,
  LlmTextGeneratorResult,
} from '../../../../src/modules/generation/domain/ports/llm-text-generator.port.js';
import { FallbackTextGenerator } from '../../../../src/modules/generation/infrastructure/fallback-text.generator.js';
import type { GeminiTextGenerator } from '../../../../src/modules/generation/infrastructure/gemini-text.generator.js';
import type { OpenAiCompatibleTextGenerator } from '../../../../src/modules/generation/infrastructure/openai-compatible-text.generator.js';
import {
  AiGenerationInvalidResponseError,
  AiGenerationRejectedError,
  AiGenerationUnavailableError,
} from '../../../../src/shared/errors.js';

const INPUT: LlmTextGeneratorInput = {
  brandId: 'brand-1',
  systemPrompt: 'sistema',
  userPrompt: 'usuario',
  mode: 'COPY',
};

const GEMINI_RESULT: LlmTextGeneratorResult = {
  model: 'gemini-3.8-flash',
  text: '{"variants":[]}',
  tokensUsed: 10,
  provider: 'GEMINI',
};

const OPENAI_RESULT: LlmTextGeneratorResult = {
  model: 'backup-model',
  text: '{"variants":[]}',
  tokensUsed: 20,
  provider: 'OPENAI_COMPATIBLE',
};

const OPENAI_CONFIG: OpenAiCompatibleConfig = {
  baseUrl: 'https://api.example.com/v1',
  apiKey: 'backup-key',
  models: ['backup-model'],
  timeoutMs: 20_000,
  maxOutputTokens: 4_096,
  jsonMode: true,
  userAgent: 'Postly-API/1.0',
  extraHeaders: {},
};

function setup(
  options: {
    geminiError?: Error;
    openAiError?: Error;
    openAiConfig?: OpenAiCompatibleConfig | null;
  } = {},
) {
  const geminiGenerate =
    options.geminiError === undefined
      ? vi.fn().mockResolvedValue(GEMINI_RESULT)
      : vi.fn().mockRejectedValue(options.geminiError);
  const openAiGenerate =
    options.openAiError === undefined
      ? vi.fn().mockResolvedValue(OPENAI_RESULT)
      : vi.fn().mockRejectedValue(options.openAiError);
  const resolveOpenAiCompatible = vi
    .fn()
    .mockResolvedValue(
      options.openAiConfig === undefined ? OPENAI_CONFIG : options.openAiConfig,
    );
  const generator = new FallbackTextGenerator(
    { generate: geminiGenerate } as unknown as GeminiTextGenerator,
    {
      generate: openAiGenerate,
    } as unknown as OpenAiCompatibleTextGenerator,
    {
      resolveOpenAiCompatible,
    } as unknown as AiConfigResolver,
  );

  return {
    generator,
    geminiGenerate,
    openAiGenerate,
    resolveOpenAiCompatible,
  };
}

describe('FallbackTextGenerator', () => {
  it('devuelve Gemini sin tocar el respaldo cuando responde bien', async () => {
    const { generator, openAiGenerate, resolveOpenAiCompatible } = setup();

    await expect(generator.generate(INPUT)).resolves.toBe(GEMINI_RESULT);
    expect(openAiGenerate).not.toHaveBeenCalled();
    expect(resolveOpenAiCompatible).not.toHaveBeenCalled();
  });

  it('usa el proveedor compatible cuando Gemini está saturado', async () => {
    const { generator, openAiGenerate, resolveOpenAiCompatible } = setup({
      geminiError: new AiGenerationUnavailableError({
        code: 'GEMINI_OVERLOADED',
        message: 'Gemini saturado',
        retryable: true,
        model: 'gemini-3.5-flash-lite',
      }),
    });

    await expect(generator.generate(INPUT)).resolves.toBe(OPENAI_RESULT);
    expect(resolveOpenAiCompatible).toHaveBeenCalledWith('brand-1');
    expect(openAiGenerate).toHaveBeenCalledWith(OPENAI_CONFIG, INPUT);
  });

  it('también usa el respaldo si Gemini no está configurado', async () => {
    const { generator, openAiGenerate } = setup({
      geminiError: new AiGenerationUnavailableError({
        code: 'GEMINI_NOT_CONFIGURED',
        message: 'Gemini no configurado',
        retryable: false,
      }),
    });

    await expect(generator.generate(INPUT)).resolves.toBe(OPENAI_RESULT);
    expect(openAiGenerate).toHaveBeenCalledOnce();
  });

  it('usa el respaldo si Gemini responde 200 con JSON inválido', async () => {
    const { generator, openAiGenerate, resolveOpenAiCompatible } = setup();
    const input: LlmTextGeneratorInput = {
      ...INPUT,
      validate: (result) => {
        if (result.provider === 'GEMINI') {
          throw new AiGenerationInvalidResponseError({
            code: 'GEMINI_INVALID_RESPONSE',
            message: 'Gemini devolvió un JSON inválido',
            retryable: true,
            model: result.model,
          });
        }
      },
    };

    await expect(generator.generate(input)).resolves.toBe(OPENAI_RESULT);
    expect(resolveOpenAiCompatible).toHaveBeenCalledWith('brand-1');
    expect(openAiGenerate).toHaveBeenCalledWith(OPENAI_CONFIG, input);
  });

  it('no usa el respaldo si la validación de Gemini es un rechazo', async () => {
    const rejection = new AiGenerationRejectedError({
      code: 'AI_OUT_OF_SCOPE',
      message: 'Fuera de alcance',
      retryable: false,
    });
    const { generator, openAiGenerate, resolveOpenAiCompatible } = setup();
    const input: LlmTextGeneratorInput = {
      ...INPUT,
      validate: () => {
        throw rejection;
      },
    };

    await expect(generator.generate(input)).rejects.toBe(rejection);
    expect(resolveOpenAiCompatible).not.toHaveBeenCalled();
    expect(openAiGenerate).not.toHaveBeenCalled();
  });

  it('no usa el respaldo ante un rechazo de seguridad', async () => {
    const rejection = new AiGenerationRejectedError({
      code: 'GEMINI_SAFETY_BLOCKED',
      message: 'Bloqueado por seguridad',
      retryable: false,
    });
    const { generator, openAiGenerate, resolveOpenAiCompatible } = setup({
      geminiError: rejection,
    });

    await expect(generator.generate(INPUT)).rejects.toBe(rejection);
    expect(resolveOpenAiCompatible).not.toHaveBeenCalled();
    expect(openAiGenerate).not.toHaveBeenCalled();
  });

  it('relanza el error de Gemini si el respaldo no está configurado', async () => {
    const geminiError = new AiGenerationUnavailableError({
      code: 'GEMINI_QUOTA_EXCEEDED',
      message: 'Cuota agotada',
      retryable: true,
    });
    const { generator, openAiGenerate } = setup({
      geminiError,
      openAiConfig: null,
    });

    await expect(generator.generate(INPUT)).rejects.toBe(geminiError);
    expect(openAiGenerate).not.toHaveBeenCalled();
  });

  it('propaga el error del respaldo si también falla', async () => {
    const openAiError = new AiGenerationUnavailableError({
      code: 'OPENAI_COMPATIBLE_OVERLOADED',
      message: 'Respaldo saturado',
      retryable: true,
      provider: 'OPENAI_COMPATIBLE',
    });
    const { generator } = setup({
      geminiError: new AiGenerationUnavailableError({
        code: 'GEMINI_OVERLOADED',
        message: 'Gemini saturado',
        retryable: true,
      }),
      openAiError,
    });

    await expect(generator.generate(INPUT)).rejects.toBe(openAiError);
  });
});
