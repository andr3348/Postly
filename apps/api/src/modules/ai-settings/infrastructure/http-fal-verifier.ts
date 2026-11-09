import { AiSettingsVerificationError } from '../../../shared/errors.js';
import type {
  FalVerifier,
  FalVerifierInput,
  ProviderVerifyResult,
} from '../domain/ports/ai-provider-verifier.js';

const FAL_MODELS_URL = 'https://api.fal.ai/v1/models?limit=1';
const TIMEOUT_MS = 10_000;

export interface HttpFalVerifierHooks {
  readonly fetchFn?: typeof fetch;
}

/** Prueba una API key de fal.ai contra su endpoint de modelos (solo lectura). */
export class HttpFalVerifier implements FalVerifier {
  private readonly fetchFn: typeof fetch;

  constructor(hooks: HttpFalVerifierHooks = {}) {
    this.fetchFn = hooks.fetchFn ?? fetch;
  }

  async verify(input: FalVerifierInput): Promise<ProviderVerifyResult> {
    let response: Response;
    try {
      response = await this.fetchFn(FAL_MODELS_URL, {
        method: 'GET',
        headers: {
          Authorization: `Key ${input.apiKey}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new AiSettingsVerificationError(
        'FAL',
        'FAL_UNREACHABLE',
        'No pudimos conectar con fal.ai. Revisa la conexión e inténtalo de nuevo.',
        503,
      );
    }

    if (response.ok) {
      return { detail: null };
    }
    if (response.status === 401 || response.status === 403) {
      throw new AiSettingsVerificationError(
        'FAL',
        'FAL_AUTH_FAILED',
        'fal.ai rechazó la API key. Verifica que sea correcta y tenga permiso de API.',
      );
    }
    throw new AiSettingsVerificationError(
      'FAL',
      'FAL_UNREACHABLE',
      `fal.ai respondió HTTP ${response.status} al validar la clave.`,
      503,
    );
  }
}
