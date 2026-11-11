import type { R2Config } from './ai-config.resolver.js';

export interface ProviderVerifyResult {
  /** Dato útil para la UI (p. ej. el modelo encontrado); nunca un secreto. */
  readonly detail: string | null;
}

export interface GeminiVerifierInput {
  readonly apiKey: string;
  readonly model: string | null;
}

export interface FalVerifierInput {
  readonly apiKey: string;
}

export interface R2VerifierInput extends R2Config {}

export interface GeminiVerifier {
  verify(input: GeminiVerifierInput): Promise<ProviderVerifyResult>;
}

export interface FalVerifier {
  verify(input: FalVerifierInput): Promise<ProviderVerifyResult>;
}

export interface R2Verifier {
  verify(input: R2VerifierInput): Promise<ProviderVerifyResult>;
}

export const GEMINI_VERIFIER: unique symbol = Symbol('GeminiVerifier');
export const FAL_VERIFIER: unique symbol = Symbol('FalVerifier');
export const R2_VERIFIER: unique symbol = Symbol('R2Verifier');
