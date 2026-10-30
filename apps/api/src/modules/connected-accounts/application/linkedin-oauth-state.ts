import { createHash } from 'node:crypto';

/**
 * Hash del `state` de LinkedIn antes de persistirlo. La base guarda solo el
 * SHA-256: un volcado de `LinkedInOAuthSession` no permite reusar el state.
 */
export function hashLinkedInOAuthState(state: string): string {
  return createHash('sha256').update(state).digest('hex');
}
