import type { OpenAiCompatibleConfig } from '../../../../src/modules/ai-settings/domain/ports/ai-config.resolver.js';
import { OpenAiCompatibleTextGenerator } from '../../../../src/modules/generation/infrastructure/openai-compatible-text.generator.js';
import {
  AiGenerationInvalidResponseError,
  AiGenerationRejectedError,
} from '../../../../src/shared/errors.js';

function config(
  overrides: Partial<OpenAiCompatibleConfig> = {},
): OpenAiCompatibleConfig {
  return {
    baseUrl: 'https://api.example.com/v1',
    apiKey: 'test-key',
    models: ['primary-model', 'fallback-model'],
    timeoutMs: 20_000,
    maxOutputTokens: 4_096,
    jsonMode: true,
    userAgent: 'Postly-API/1.0',
    extraHeaders: {},
    ...overrides,
  };
}

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const GENERATED_TEXT = JSON.stringify({
  variants: [
    {
      title: 'Titular',
      copy: 'Copy',
      hashtags: ['#Marketing'],
      cta: 'CTA',
      mediaPrompt: 'Media',
      altText: 'Alt',
    },
  ],
});

describe('OpenAiCompatibleTextGenerator', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('llama a /chat/completions con system/user y devuelve modelo y tokens', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      response({
        choices: [
          { message: { content: GENERATED_TEXT }, finish_reason: 'stop' },
        ],
        usage: { total_tokens: 321 },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const generator = new OpenAiCompatibleTextGenerator();
    const result = await generator.generate(config(), {
      systemPrompt: 'sistema',
      userPrompt: 'usuario',
      mode: 'COPY',
    });

    expect(result).toMatchObject({
      model: 'primary-model',
      tokensUsed: 321,
      text: GENERATED_TEXT,
      provider: 'OPENAI_COMPATIBLE',
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.example.com/v1/chat/completions');
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer test-key',
      'User-Agent': 'Postly-API/1.0',
    });
    expect(init.headers).not.toHaveProperty('x-opencode-session');
    const body = JSON.parse(String(init.body)) as {
      model: string;
      messages: Array<{ role: string; content: string }>;
      temperature: number;
      max_tokens: number;
      response_format?: { type: string };
    };
    expect(body).toMatchObject({
      model: 'primary-model',
      temperature: 0.7,
      max_tokens: 4_096,
      response_format: { type: 'json_object' },
    });
    expect(body.messages).toEqual([
      { role: 'system', content: 'sistema' },
      { role: 'user', content: 'usuario' },
    ]);
  });

  it('añade User-Agent, cabeceras extra y sesión estable para OpenCode Go', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      response({
        choices: [{ message: { content: GENERATED_TEXT } }],
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const generator = new OpenAiCompatibleTextGenerator();
    await generator.generate(
      config({
        baseUrl: 'https://opencode.ai/inference/go/openai/v1',
        models: ['deepseek-v4.1-flash'],
        userAgent: 'Postly-API/test',
        extraHeaders: { 'X-Title': 'Postly' },
      }),
      {
        brandId: 'brand-42',
        systemPrompt: 's',
        userPrompt: 'u',
        mode: 'COPY',
      },
    );

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.headers).toMatchObject({
      'Content-Type': 'application/json',
      'User-Agent': 'Postly-API/test',
      'X-Title': 'Postly',
      'x-opencode-session': 'ses_postly_brand-42',
      Authorization: 'Bearer test-key',
    });
  });

  it('respeta una sesión de OpenCode Go configurada explícitamente', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      response({
        choices: [{ message: { content: GENERATED_TEXT } }],
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const generator = new OpenAiCompatibleTextGenerator();
    await generator.generate(
      config({
        baseUrl: 'https://opencode.ai/inference/go/openai/v1',
        extraHeaders: { 'x-opencode-session': 'ses_custom' },
      }),
      {
        brandId: 'brand-42',
        systemPrompt: 's',
        userPrompt: 'u',
        mode: 'COPY',
      },
    );

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.headers).toMatchObject({
      'x-opencode-session': 'ses_custom',
    });
  });

  it('omite Authorization y response_format para endpoints locales sin JSON mode', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      response({
        choices: [{ message: { content: GENERATED_TEXT } }],
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const generator = new OpenAiCompatibleTextGenerator();
    await generator.generate(
      config({ apiKey: null, jsonMode: false, models: ['local-model'] }),
      { systemPrompt: 's', userPrompt: 'u', mode: 'IDEAS' },
    );

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.headers).not.toHaveProperty('Authorization');
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body).not.toHaveProperty('response_format');
    expect(body).toMatchObject({ temperature: 0.7 });
  });

  it('reintenta con el modelo de respaldo ante 429', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        response({ error: { message: 'rate limit' } }, 429),
      )
      .mockResolvedValueOnce(
        response({
          choices: [{ message: { content: GENERATED_TEXT } }],
          usage: { prompt_tokens: 10, completion_tokens: 20 },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const generator = new OpenAiCompatibleTextGenerator();
    const result = await generator.generate(config(), {
      systemPrompt: 's',
      userPrompt: 'u',
      mode: 'COPY',
    });

    expect(result.model).toBe('fallback-model');
    expect(result.tokensUsed).toBe(30);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('reintenta con el siguiente modelo si la validación del primero falla', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        response({
          choices: [{ message: { content: GENERATED_TEXT } }],
        }),
      )
      .mockResolvedValueOnce(
        response({
          choices: [{ message: { content: GENERATED_TEXT } }],
          usage: { total_tokens: 44 },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const validate = vi.fn((result: { model: string }) => {
      if (result.model === 'primary-model') {
        throw new AiGenerationInvalidResponseError({
          code: 'OPENAI_COMPATIBLE_INVALID_RESPONSE',
          message: 'JSON inválido',
          retryable: true,
          model: result.model,
          provider: 'OPENAI_COMPATIBLE',
        });
      }
    });
    const generator = new OpenAiCompatibleTextGenerator();
    const result = await generator.generate(config(), {
      systemPrompt: 's',
      userPrompt: 'u',
      mode: 'COPY',
      validate,
    });

    expect(result.model).toBe('fallback-model');
    expect(result.tokensUsed).toBe(44);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(validate).toHaveBeenCalledTimes(2);
  });

  it('no pasa al siguiente modelo si la validación es un rechazo', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      response({
        choices: [{ message: { content: GENERATED_TEXT } }],
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const rejection = new AiGenerationRejectedError({
      code: 'AI_OUT_OF_SCOPE',
      message: 'Fuera de alcance',
      retryable: false,
      provider: 'OPENAI_COMPATIBLE',
    });
    const generator = new OpenAiCompatibleTextGenerator();

    await expect(
      generator.generate(config(), {
        systemPrompt: 's',
        userPrompt: 'u',
        mode: 'COPY',
        validate: () => {
          throw rejection;
        },
      }),
    ).rejects.toBe(rejection);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('clasifica 503 por alta demanda como reintentable', async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        response(
          {
            error: {
              message: 'The model is overloaded. Please try again later.',
            },
          },
          503,
        ),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const generator = new OpenAiCompatibleTextGenerator();

    await expect(
      generator.generate(config(), {
        systemPrompt: 's',
        userPrompt: 'u',
        mode: 'COPY',
      }),
    ).rejects.toMatchObject({
      code: 'OPENAI_COMPATIBLE_OVERLOADED',
      provider: 'OPENAI_COMPATIBLE',
      model: 'fallback-model',
      retryable: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('no reintenta errores de autenticación', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        response({ error: { message: 'invalid api key' } }, 401),
      );
    vi.stubGlobal('fetch', fetchMock);

    const generator = new OpenAiCompatibleTextGenerator();

    await expect(
      generator.generate(config(), {
        systemPrompt: 's',
        userPrompt: 'u',
        mode: 'COPY',
      }),
    ).rejects.toMatchObject({
      code: 'OPENAI_COMPATIBLE_AUTH_FAILED',
      provider: 'OPENAI_COMPATIBLE',
      retryable: false,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('clasifica el timeout como reintentable', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValue(new DOMException('timeout', 'TimeoutError'));
    vi.stubGlobal('fetch', fetchMock);

    const generator = new OpenAiCompatibleTextGenerator();

    await expect(
      generator.generate(config({ models: ['primary-model'] }), {
        systemPrompt: 's',
        userPrompt: 'u',
        mode: 'COPY',
      }),
    ).rejects.toMatchObject({
      code: 'OPENAI_COMPATIBLE_TIMEOUT',
      provider: 'OPENAI_COMPATIBLE',
      retryable: true,
      httpStatus: 504,
    });
  });

  it('rechaza un content filter sin reintentar', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      response({
        choices: [
          {
            message: { content: '' },
            finish_reason: 'content_filter',
          },
        ],
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const generator = new OpenAiCompatibleTextGenerator();

    await expect(
      generator.generate(config({ models: ['primary-model'] }), {
        systemPrompt: 's',
        userPrompt: 'u',
        mode: 'COPY',
      }),
    ).rejects.toMatchObject({
      name: 'AiGenerationRejectedError',
      code: 'OPENAI_COMPATIBLE_REJECTED',
      provider: 'OPENAI_COMPATIBLE',
      retryable: false,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rechaza contenido vacío y acepta content en partes', async () => {
    const emptyFetch = vi
      .fn()
      .mockResolvedValue(response({ choices: [{ message: { content: '' } }] }));
    vi.stubGlobal('fetch', emptyFetch);

    const generator = new OpenAiCompatibleTextGenerator();
    await expect(
      generator.generate(config({ models: ['primary-model'] }), {
        systemPrompt: 's',
        userPrompt: 'u',
        mode: 'COPY',
      }),
    ).rejects.toMatchObject({
      code: 'OPENAI_COMPATIBLE_INVALID_RESPONSE',
      provider: 'OPENAI_COMPATIBLE',
      retryable: true,
    });

    const partsFetch = vi.fn().mockResolvedValue(
      response({
        choices: [
          {
            message: {
              content: [{ type: 'text', text: GENERATED_TEXT }],
            },
          },
        ],
      }),
    );
    vi.stubGlobal('fetch', partsFetch);

    await expect(
      generator.generate(config({ models: ['primary-model'] }), {
        systemPrompt: 's',
        userPrompt: 'u',
        mode: 'COPY',
      }),
    ).resolves.toMatchObject({
      text: GENERATED_TEXT,
      provider: 'OPENAI_COMPATIBLE',
    });
  });
});
