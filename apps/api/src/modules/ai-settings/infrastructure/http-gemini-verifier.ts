import {
  AiSettingsVerificationError,
  type AiSettingsVerificationCode,
} from '../../../shared/errors.js';
import type {
  GeminiVerifier,
  GeminiVerifierInput,
  ProviderVerifyResult,
} from '../domain/ports/ai-provider-verifier.js';

const GEMINI_MODELS_URL =
  'https://generativelanguage.googleapis.com/v1beta/models';
const TIMEOUT_MS = 10_000;

export interface HttpGeminiVerifierHooks {
  readonly fetchFn?: typeof fetch;
}

/**
 * Prueba una API key de Gemini contra el endpoint de modelos (solo lectura).
 * Si se indica un modelo, valida además que exista.
 */
export class HttpGeminiVerifier implements GeminiVerifier {
  private readonly fetchFn: typeof fetch;

  constructor(hooks: HttpGeminiVerifierHooks = {}) {
    this.fetchFn = hooks.fetchFn ?? fetch;
  }

  async verify(input: GeminiVerifierInput): Promise<ProviderVerifyResult> {
    const listResponse = await this.request(
      `${GEMINI_MODELS_URL}?pageSize=1`,
      input.apiKey,
    );
    if (!listResponse.ok) {
      throw this.errorForStatus(listResponse.status);
    }

    if (input.model === null || input.model.trim() === '') {
      return { detail: null };
    }

    const model = input.model.trim();
    const modelResponse = await this.request(
      `${GEMINI_MODELS_URL}/${encodeURIComponent(model)}`,
      input.apiKey,
    );
    if (!modelResponse.ok) {
      if (modelResponse.status === 404) {
        throw new AiSettingsVerificationError(
          'GEMINI',
          'GEMINI_MODEL_NOT_FOUND',
          `El modelo "${model}" no existe o no está disponible con esta clave.`,
        );
      }
      throw this.errorForStatus(modelResponse.status);
    }
    return { detail: model };
  }

  private async request(url: string, apiKey: string): Promise<Response> {
    try {
      return await this.fetchFn(url, {
        method: 'GET',
        headers: { 'x-goog-api-key': apiKey },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new AiSettingsVerificationError(
        'GEMINI',
        'GEMINI_UNREACHABLE',
        'No pudimos conectar con Gemini. Revisa la conexión e inténtalo de nuevo.',
        503,
      );
    }
  }

  private errorForStatus(status: number): AiSettingsVerificationError {
    if (status === 401 || status === 403) {
      return new AiSettingsVerificationError(
        'GEMINI',
        'GEMINI_AUTH_FAILED',
        'Gemini rechazó la API key. Verifica que sea correcta y esté activa.',
      );
    }
    const code: AiSettingsVerificationCode = 'GEMINI_AUTH_FAILED';
    return new AiSettingsVerificationError(
      'GEMINI',
      code,
      `Gemini respondió HTTP ${status} al validar la clave.`,
      400,
    );
  }
}
