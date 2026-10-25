import { Inject, Injectable, Logger } from '@nestjs/common';
import { LinkedInOAuthError } from '../../../shared/errors.js';
import {
  CONNECTED_ACCOUNTS_REPOSITORY,
  type ConnectedAccountsRepository,
} from '../domain/ports/connected-accounts.repository.js';
import {
  LINKEDIN_OAUTH_CLIENT,
  type LinkedInOAuthClient,
} from '../domain/ports/linkedin-oauth-client.port.js';
import type {
  AccountPlatform,
  ConnectedAccountWithCredentials,
} from '../domain/connected-account.entity.js';

/** Se renueva cuando al access token le quedan 7 días o menos. */
const REFRESH_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export interface RefreshLinkedInAccountInput {
  readonly brandId: string;
  readonly account: ConnectedAccountWithCredentials;
  /** Ignora la ventana de 7 días (diagnóstico/tests). */
  readonly force?: boolean;
}

/**
 * Renovación híbrida del OAuth de LinkedIn:
 * - Con `refreshToken`: obtiene un access token nuevo y actualiza la cuenta.
 * - Sin `refreshToken`: al vencer el access (60 días) marca `EXPIRED` para que
 *   la UI pida reconectar.
 * - Si el refresh token venció o fue revocado: también marca `EXPIRED`.
 *
 * Se ejecuta de forma perezosa antes de listar cuentas o entregar credenciales
 * al dispatch; no hay cron ni dependencia nueva.
 */
@Injectable()
export class RefreshLinkedInTokenUseCase {
  private readonly logger = new Logger(RefreshLinkedInTokenUseCase.name);

  constructor(
    @Inject(CONNECTED_ACCOUNTS_REPOSITORY)
    private readonly accounts: ConnectedAccountsRepository,
    @Inject(LINKEDIN_OAUTH_CLIENT) private readonly client: LinkedInOAuthClient,
  ) {}

  async executeForBrand(
    brandId: string,
    platforms: readonly AccountPlatform[],
  ): Promise<void> {
    if (!platforms.includes('LINKEDIN')) {
      return;
    }
    const account = await this.accounts.findByBrandAndPlatform(brandId, 'LINKEDIN');
    if (account === null) {
      return;
    }
    await this.execute({ brandId, account });
  }

  async execute(
    input: RefreshLinkedInAccountInput,
  ): Promise<ConnectedAccountWithCredentials | null> {
    const { brandId, account } = input;
    if (account.platform !== 'LINKEDIN' || account.status === 'DISCONNECTED') {
      return account;
    }

    const now = Date.now();
    const accessExpired =
      account.expiresAt !== null && account.expiresAt.getTime() <= now;

    // Sin refresh token no hay renovación posible: solo marcar el vencimiento.
    if (account.refreshToken === null) {
      if (accessExpired) {
        await this.accounts.markExpired(brandId, ['LINKEDIN']);
      }
      return account;
    }

    if (
      account.refreshTokenExpiresAt !== null &&
      account.refreshTokenExpiresAt.getTime() <= now
    ) {
      await this.accounts.markExpired(brandId, ['LINKEDIN']);
      return account;
    }

    const nearExpiry =
      account.expiresAt === null ||
      account.expiresAt.getTime() <= now + REFRESH_WINDOW_MS;
    if (
      !input.force &&
      account.status === 'CONNECTED' &&
      !nearExpiry
    ) {
      return account;
    }

    try {
      const refreshed = await this.client.refreshAccessToken(account.refreshToken);
      await this.accounts.updateTokens(brandId, 'LINKEDIN', {
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken ?? account.refreshToken,
        expiresAt: refreshed.expiresAt,
        refreshTokenExpiresAt:
          refreshed.refreshTokenExpiresAt ?? account.refreshTokenExpiresAt,
        scope: refreshed.scope ?? account.scope,
      });
      return null;
    } catch (error: unknown) {
      const linkedInError = error instanceof LinkedInOAuthError ? error : null;
      const unrecoverable =
        linkedInError !== null &&
        (linkedInError.code === 'LINKEDIN_REFRESH_FAILED' ||
          linkedInError.code === 'LINKEDIN_TOKEN_EXPIRED' ||
          linkedInError.code === 'LINKEDIN_SCOPE_MISSING');
      if (unrecoverable || accessExpired) {
        await this.accounts.markExpired(brandId, ['LINKEDIN']);
      } else {
        // Error transitorio: conservar la conexión y reintentar en la próxima
        // lectura. Nunca se registran tokens.
        this.logger.warn(
          `No se pudo renovar el token de LinkedIn: ${linkedInError?.code ?? 'UNKNOWN'}`,
        );
      }
      return account;
    }
  }
}
