import { Injectable, Logger } from '@nestjs/common';
import type { OpenAiCompatibleConfig } from '../../ai-settings/domain/ports/ai-config.resolver.js';
import {
  AiGenerationError,
  AiGenerationInvalidResponseError,
  AiGenerationRejectedError,
  AiGenerationUnavailableError,
} from '../../../shared/errors.js';
import type {
  LlmTextGeneratorInput,
  LlmTextGeneratorResult,
} from '../domain/ports/llm-text-generator.port.js';

const RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504]);
const CONTENT_FILTER_REJECTION =
  'El proveedor de respaldo bloqueó la solicitud por sus políticas de contenido. Ajusta el brief e inténtalo de nuevo.';

interface ChatCompletionContentPart {
  readonly text?: unknown;
}

interface ChatCompletionMessage {
  readonly content?: unknown;
  readonly refusal?: unknown;
}

interface ChatCompletionChoice {
  readonly message?: ChatCompletionMessage;
  readonly finish_reason?: unknown;
}

interface ChatCompletionUsage {
  readonly total_tokens?: unknown;
  readonly prompt_tokens?: unknown;
  readonly completion_tokens?: unknown;
}

interface ChatCompletionResponseBody {
  readonly choices?: readonly ChatCompletionChoice[];
  readonly usage?: ChatCompletionUsage;
  readonly error?: {
    readonly message?: unknown;
    readonly type?: unknown;
    readonly code?: unknown;
  };
}

type OpenAiCompatibleFailureKind = 'http' | 'timeout' | 'network';

class OpenAiCompatibleHttpError extends Error {
  constructor(
    readonly kind: OpenAiCompatibleFailureKind,
    readonly status: number | null,
    message: string,
    readonly upstreamCode?: string,
  ) {
    super(message);
    this.name = 'OpenAiCompatibleHttpError';
  }
}

/**
 * Adaptador mínimo para cualquier API compatible con `POST /chat/completions`
 * de OpenAI (OpenAI, OpenRouter, Groq, DeepSeek, Together, Ollama, LM Studio…).
 * No usa SDK: el borde queda testeable con `fetch` mockeado y sin dependencias
 * nuevas. La base URL debe incluir `/v1` (o el prefijo equivalente); el
 * adaptador añade `/chat/completions`.
 */
@Injectable()
export class OpenAiCompatibleTextGenerator {
  private readonly logger = new Logger(OpenAiCompatibleTextGenerator.name);

  async generate(
    config: OpenAiCompatibleConfig,
    input: LlmTextGeneratorInput,
  ): Promise<LlmTextGeneratorResult> {
    if (config.models.length === 0) {
      throw new AiGenerationUnavailableError({
        code: 'OPENAI_COMPATIBLE_NOT_CONFIGURED',
        message:
          'El proveedor de respaldo de IA no está configurado. Avisa al administrador.',
        retryable: false,
        provider: 'OPENAI_COMPATIBLE',
      });
    }

    let lastError: unknown = null;
    for (let index = 0; index < config.models.length; index += 1) {
      const model = config.models[index];
      try {
        const result = await this.generateWithModel(config, model, input);
        input.validate?.(result);
        return result;
      } catch (error) {
        lastError = error;
        this.logFailure(model, error, 'warn');
        const isLast = index === config.models.length - 1;
        if (isLast || !isRetryable(error)) {
          throw toDomainError(error, model);
        }
        const nextModel = config.models[index + 1];
        this.logger.warn(
          `Reintentando con el modelo compatible ${nextModel ?? model}`,
        );
      }
    }

    throw toDomainError(
      lastError,
      config.models[config.models.length - 1] ?? 'unknown',
    );
  }

  private async generateWithModel(
    config: OpenAiCompatibleConfig,
    model: string,
    input: LlmTextGeneratorInput,
  ): Promise<LlmTextGeneratorResult> {
    const body = {
      model,
      messages: [
        { role: 'system', content: input.systemPrompt },
        { role: 'user', content: input.userPrompt },
      ],
      temperature: input.mode === 'INSIGHTS' ? 0.4 : 0.7,
      max_tokens: config.maxOutputTokens,
      ...(config.jsonMode ? { response_format: { type: 'json_object' } } : {}),
    };
    const headers: Record<string, string> = {
      ...config.extraHeaders,
      'Content-Type': 'application/json',
      'User-Agent': config.userAgent,
    };
    applyOpenCodeSessionHeader(headers, config.baseUrl, input.brandId);
    if (config.apiKey !== null) {
      headers['Authorization'] = `Bearer ${config.apiKey}`;
    }

    let response: Response;
    try {
      response = await fetch(chatCompletionsUrl(config.baseUrl), {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(config.timeoutMs),
      });
    } catch (error) {
      if (isTimeoutError(error)) {
        throw new OpenAiCompatibleHttpError(
          'timeout',
          null,
          'El proveedor de respaldo agotó el tiempo de espera',
        );
      }
      throw new OpenAiCompatibleHttpError(
        'network',
        null,
        'No se pudo conectar con el proveedor de respaldo',
      );
    }

    const responseBody = (await response
      .json()
      .catch(() => null)) as ChatCompletionResponseBody | null;

    if (!response.ok) {
      throw new OpenAiCompatibleHttpError(
        'http',
        response.status,
        typeof responseBody?.error?.message === 'string'
          ? responseBody.error.message
          : `El proveedor de respaldo respondió HTTP ${response.status}`,
        upstreamErrorCode(responseBody),
      );
    }

    if (responseBody === null) {
      throw invalidResponse(
        model,
        'El proveedor de respaldo devolvió una respuesta vacía. Vuelve a intentarlo.',
      );
    }

    const choice = responseBody.choices?.[0];
    if (
      (typeof choice?.message?.refusal === 'string' &&
        choice.message.refusal.trim() !== '') ||
      choice?.finish_reason === 'content_filter'
    ) {
      throw new AiGenerationRejectedError({
        code: 'OPENAI_COMPATIBLE_REJECTED',
        message: CONTENT_FILTER_REJECTION,
        retryable: false,
        model,
        provider: 'OPENAI_COMPATIBLE',
      });
    }

    const text = extractText(choice?.message?.content).trim();
    if (text === '') {
      throw invalidResponse(
        model,
        'El proveedor de respaldo no devolvió texto utilizable. Vuelve a intentarlo.',
      );
    }

    return {
      model,
      text,
      tokensUsed: extractTokens(responseBody.usage),
      provider: 'OPENAI_COMPATIBLE',
    };
  }

  private logFailure(
    model: string,
    error: unknown,
    level: 'warn' | 'error',
  ): void {
    if (error instanceof OpenAiCompatibleHttpError) {
      const detail = error.message.replace(/\s+/g, ' ').slice(0, 300);
      this.logger[level](
        `OpenAI-compatible ${model} (${error.kind} ${error.status ?? 'n/a'}): ${detail}`,
      );
      return;
    }
    if (error instanceof AiGenerationError) {
      this.logger[level](`OpenAI-compatible ${model}: ${error.code}`);
      return;
    }
    this.logger[level](`OpenAI-compatible ${model}: error inesperado`);
  }
}

function chatCompletionsUrl(baseUrl: string): string {
  const normalized = baseUrl.replace(/\/+$/, '');
  return normalized.endsWith('/chat/completions')
    ? normalized
    : `${normalized}/chat/completions`;
}

/**
 * OpenCode Go pide una sesión estable en `x-opencode-session` para enrutar y
 * reutilizar caché de prompt. Se deriva de la marca para no compartir sesión
 * entre marcas; un valor explícito en EXTRA_HEADERS tiene prioridad.
 */
function applyOpenCodeSessionHeader(
  headers: Record<string, string>,
  baseUrl: string,
  brandId: string | null | undefined,
): void {
  if (!isOpenCodeHost(baseUrl)) {
    return;
  }
  const alreadySet = Object.keys(headers).some(
    (name) => name.toLowerCase() === 'x-opencode-session',
  );
  if (!alreadySet) {
    headers['x-opencode-session'] = `ses_postly_${brandId ?? 'global'}`;
  }
}

function isOpenCodeHost(baseUrl: string): boolean {
  try {
    const hostname = new URL(baseUrl).hostname.toLowerCase();
    return hostname === 'opencode.ai' || hostname.endsWith('.opencode.ai');
  } catch {
    return false;
  }
}

function upstreamErrorCode(
  responseBody: ChatCompletionResponseBody | null,
): string | undefined {
  if (typeof responseBody?.error?.code === 'string') {
    return responseBody.error.code;
  }
  if (typeof responseBody?.error?.type === 'string') {
    return responseBody.error.type;
  }
  return undefined;
}

function extractText(content: unknown): string {
  if (typeof content === 'string') {
    return content;
  }
  if (!Array.isArray(content)) {
    return '';
  }
  return content
    .map((part: unknown) => {
      if (typeof part === 'string') {
        return part;
      }
      if (part !== null && typeof part === 'object') {
        const text = (part as ChatCompletionContentPart).text;
        return typeof text === 'string' ? text : '';
      }
      return '';
    })
    .join('');
}

function extractTokens(usage: ChatCompletionUsage | undefined): number | null {
  if (usage === undefined) {
    return null;
  }
  if (typeof usage.total_tokens === 'number') {
    return usage.total_tokens;
  }
  if (
    typeof usage.prompt_tokens === 'number' &&
    typeof usage.completion_tokens === 'number'
  ) {
    return usage.prompt_tokens + usage.completion_tokens;
  }
  return null;
}

function isTimeoutError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === 'TimeoutError' || error.name === 'AbortError')
  );
}

function isRetryable(error: unknown): boolean {
  if (error instanceof AiGenerationError) {
    return error.retryable;
  }
  if (!(error instanceof OpenAiCompatibleHttpError)) {
    return false;
  }
  if (error.kind !== 'http') {
    return true;
  }
  return error.status !== null && RETRYABLE_STATUSES.has(error.status);
}

function isHighDemand(error: OpenAiCompatibleHttpError): boolean {
  const detail = `${error.upstreamCode ?? ''} ${error.message}`.toLowerCase();
  return (
    detail.includes('overload') ||
    detail.includes('high demand') ||
    detail.includes('busy') ||
    detail.includes('capacity') ||
    detail.includes('try again later')
  );
}

function invalidResponse(
  model: string,
  message: string,
): AiGenerationInvalidResponseError {
  return new AiGenerationInvalidResponseError({
    code: 'OPENAI_COMPATIBLE_INVALID_RESPONSE',
    message,
    retryable: true,
    model,
    provider: 'OPENAI_COMPATIBLE',
  });
}

function toDomainError(error: unknown, model: string): Error {
  if (error instanceof AiGenerationError) {
    return error;
  }
  if (!(error instanceof OpenAiCompatibleHttpError)) {
    return new AiGenerationUnavailableError({
      code: 'OPENAI_COMPATIBLE_UNKNOWN',
      message:
        'Ocurrió un error inesperado con el proveedor de respaldo de IA. Vuelve a intentarlo.',
      retryable: true,
      model,
      provider: 'OPENAI_COMPATIBLE',
    });
  }

  if (error.kind === 'timeout') {
    return new AiGenerationUnavailableError({
      code: 'OPENAI_COMPATIBLE_TIMEOUT',
      message:
        'El proveedor de respaldo de IA tardó demasiado en responder. Vuelve a intentarlo.',
      retryable: true,
      httpStatus: 504,
      model,
      provider: 'OPENAI_COMPATIBLE',
    });
  }
  if (error.kind === 'network') {
    return new AiGenerationUnavailableError({
      code: 'OPENAI_COMPATIBLE_UNREACHABLE',
      message:
        'No pudimos conectar con el proveedor de respaldo de IA. Revisa la conexión y vuelve a intentarlo.',
      retryable: true,
      model,
      provider: 'OPENAI_COMPATIBLE',
    });
  }

  if (error.status === 401 || error.status === 403) {
    return new AiGenerationUnavailableError({
      code: 'OPENAI_COMPATIBLE_AUTH_FAILED',
      message:
        'No pudimos autenticar con el proveedor de respaldo de IA. Avisa al administrador.',
      retryable: false,
      model,
      provider: 'OPENAI_COMPATIBLE',
    });
  }
  if (error.status === 404) {
    return new AiGenerationUnavailableError({
      code: 'OPENAI_COMPATIBLE_MODEL_NOT_FOUND',
      message:
        'El modelo de respaldo configurado no está disponible. Avisa al administrador.',
      retryable: false,
      model,
      provider: 'OPENAI_COMPATIBLE',
    });
  }
  if (error.status === 429) {
    return new AiGenerationUnavailableError({
      code: 'OPENAI_COMPATIBLE_QUOTA_EXCEEDED',
      message:
        'El proveedor de respaldo de IA alcanzó su límite de uso o cuota. Espera unos minutos y vuelve a intentarlo.',
      retryable: true,
      httpStatus: 429,
      model,
      provider: 'OPENAI_COMPATIBLE',
    });
  }
  if (error.status === 503) {
    if (isHighDemand(error)) {
      return new AiGenerationUnavailableError({
        code: 'OPENAI_COMPATIBLE_OVERLOADED',
        message:
          'El proveedor de respaldo de IA está saturado por alta demanda. Espera un minuto y vuelve a intentarlo.',
        retryable: true,
        model,
        provider: 'OPENAI_COMPATIBLE',
      });
    }
    return new AiGenerationUnavailableError({
      code: 'OPENAI_COMPATIBLE_UNAVAILABLE',
      message:
        'El proveedor de respaldo de IA no está disponible temporalmente. Vuelve a intentarlo en unos minutos.',
      retryable: true,
      model,
      provider: 'OPENAI_COMPATIBLE',
    });
  }
  if (error.status === 500 || error.status === 502 || error.status === 504) {
    return new AiGenerationUnavailableError({
      code: 'OPENAI_COMPATIBLE_UPSTREAM_ERROR',
      message:
        'El proveedor de respaldo de IA devolvió un error temporal. Vuelve a intentarlo.',
      retryable: true,
      httpStatus: 502,
      model,
      provider: 'OPENAI_COMPATIBLE',
    });
  }

  return new AiGenerationUnavailableError({
    code: 'OPENAI_COMPATIBLE_UNKNOWN',
    message:
      'Ocurrió un error inesperado con el proveedor de respaldo de IA. Vuelve a intentarlo.',
    retryable: true,
    model,
    provider: 'OPENAI_COMPATIBLE',
  });
}
