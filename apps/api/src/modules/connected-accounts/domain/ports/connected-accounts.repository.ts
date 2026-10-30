import type {
  AccountAuthType,
  AccountPlatform,
  AccountStatus,
  ConnectedAccount,
  ConnectedAccountWithCredentials,
} from '../connected-account.entity.js';

export const CONNECTED_ACCOUNTS_REPOSITORY: unique symbol = Symbol('CONNECTED_ACCOUNTS_REPOSITORY');

export interface UpsertAccountPayload {
  platform: AccountPlatform;
  accountName: string;
  externalAccountId: string;
  accessToken: string;
  /** `null` limpia el refresh token; `undefined` no lo modifica. */
  refreshToken?: string | null;
  expiresAt?: Date | null;
  refreshTokenExpiresAt?: Date | null;
  scope?: string | null;
  status: AccountStatus;
  /** Default `MANUAL` (token pegado a mano). */
  authType?: AccountAuthType;
  metaPageId?: string | null;
}

/** Actualización de solo credenciales (refresh de token), sin tocar metadatos. */
export interface UpdateAccountTokensPayload {
  accessToken: string;
  /** `undefined` conserva el refresh token actual. */
  refreshToken?: string;
  expiresAt: Date | null;
  /** `undefined` conserva el vencimiento actual del refresh token. */
  refreshTokenExpiresAt?: Date | null;
  scope?: string | null;
}

/**
 * Persistencia atómica del alta OAuth de una Page: crea/actualiza Facebook y,
 * si la marca ya tiene su Instagram de esa misma página, sincroniza el token
 * de Instagram (comparten Page access token).
 */
export interface MetaPageConnectionPayload {
  readonly page: {
    readonly externalAccountId: string;
    readonly accountName: string;
    readonly accessToken: string;
    readonly expiresAt: Date | null;
    readonly scope: string | null;
  };
  /** `null` = no tocar Instagram (aún no conectado o no aplica). */
  readonly instagram: {
    readonly externalAccountId: string;
    readonly accountName: string;
  } | null;
}

export interface MetaPageConnectionResult {
  readonly account: ConnectedAccount;
  readonly instagram: ConnectedAccount | null;
}

export interface ConnectedAccountsRepository {
  upsertAccount(brandId: string, payload: UpsertAccountPayload): Promise<ConnectedAccount>;
  findAllByBrand(brandId: string): Promise<ConnectedAccount[]>;
  findByBrandAndPlatform(
    brandId: string,
    platform: AccountPlatform,
  ): Promise<ConnectedAccountWithCredentials | null>;
  /** Actualiza solo tokens (usado por el refresh OAuth de LinkedIn). */
  updateTokens(
    brandId: string,
    platform: AccountPlatform,
    payload: UpdateAccountTokensPayload,
  ): Promise<ConnectedAccount>;
  /** Alta/actualización de la Page como OAuth, con sincronía opcional de IG. */
  upsertMetaPage(
    brandId: string,
    payload: MetaPageConnectionPayload,
  ): Promise<MetaPageConnectionResult>;
  disconnectAccount(brandId: string, platform: AccountPlatform): Promise<boolean>;
  /** Marca cuentas como EXPIRED conservando sus tokens (reintento de OAuth). */
  markExpired(brandId: string, platforms: AccountPlatform[]): Promise<void>;
  getCredentialsForDispatch(
    brandId: string,
    platforms: AccountPlatform[],
  ): Promise<ConnectedAccountWithCredentials[]>;
}
