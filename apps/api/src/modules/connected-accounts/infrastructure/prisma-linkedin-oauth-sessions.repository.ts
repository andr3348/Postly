import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../shared/prisma/prisma.service.js';
import { decrypt, encrypt } from '../../../shared/encryption.js';
import type {
  LinkedInOAuthSession,
  LinkedInOAuthSessionStatus,
  LinkedInOrganizationAsset,
  LinkedInTokenSet,
} from '../domain/linkedin-oauth.entity.js';
import type {
  CreateLinkedInOAuthSessionInput,
  LinkedInOAuthSessionsRepository,
} from '../domain/ports/linkedin-oauth-sessions.repository.js';

interface StoredPayload {
  readonly tokens: {
    readonly accessToken: string;
    readonly refreshToken: string | null;
    readonly expiresAt: string | null;
    readonly refreshTokenExpiresAt: string | null;
    readonly scope: string | null;
  };
  readonly organizations: readonly LinkedInOrganizationAsset[];
}

/**
 * Persistencia de sesiones OAuth de LinkedIn. El payload con tokens se cifra
 * aquí (AES-256-GCM, misma clave que las credenciales) y nunca sale en claro.
 */
@Injectable()
export class PrismaLinkedInOAuthSessionsRepository
  implements LinkedInOAuthSessionsRepository
{
  private readonly encryptionKey: string;

  constructor(
    private readonly prisma: PrismaService,
    configService: ConfigService,
  ) {
    const key = configService.get<string>('ENCRYPTION_KEY');
    if (key === undefined || key === '') {
      throw new Error(
        '[connected-accounts] Missing ENCRYPTION_KEY. Define it in the api environment (64 hex chars).',
      );
    }
    this.encryptionKey = key;
  }

  async createSession(
    input: CreateLinkedInOAuthSessionInput,
  ): Promise<LinkedInOAuthSession> {
    const row = await this.prisma.client.linkedInOAuthSession.create({
      data: {
        brandId: input.brandId,
        userId: input.userId,
        stateHash: input.stateHash,
        expiresAt: input.expiresAt,
      },
    });
    return toDomainSession(row, null, null);
  }

  async findByStateHash(stateHash: string): Promise<LinkedInOAuthSession | null> {
    const row = await this.prisma.client.linkedInOAuthSession.findUnique({
      where: { stateHash },
    });
    return row === null ? null : toDomainSession(row, null, null);
  }

  async getSession(id: string): Promise<LinkedInOAuthSession | null> {
    const row = await this.prisma.client.linkedInOAuthSession.findUnique({
      where: { id },
    });
    if (row === null) {
      return null;
    }
    const payload = this.decryptPayload(row.encryptedPayload);
    return toDomainSession(row, payload?.organizations ?? null, payload?.tokens ?? null);
  }

  async consumeState(id: string, now: Date): Promise<boolean> {
    const consumed = await this.prisma.client.linkedInOAuthSession.updateMany({
      where: {
        id,
        status: 'PENDING',
        stateConsumedAt: null,
        expiresAt: { gt: now },
      },
      data: { stateConsumedAt: now },
    });
    return consumed.count > 0;
  }

  async markReady(
    id: string,
    tokens: LinkedInTokenSet,
    organizations: readonly LinkedInOrganizationAsset[],
  ): Promise<void> {
    const payload: StoredPayload = {
      tokens: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresAt: tokens.expiresAt?.toISOString() ?? null,
        refreshTokenExpiresAt: tokens.refreshTokenExpiresAt?.toISOString() ?? null,
        scope: tokens.scope,
      },
      organizations,
    };
    await this.prisma.client.linkedInOAuthSession.update({
      where: { id },
      data: {
        status: 'READY',
        encryptedPayload: encrypt(JSON.stringify(payload), this.encryptionKey),
      },
    });
  }

  async markFailed(id: string, code: string, message: string): Promise<void> {
    await this.prisma.client.linkedInOAuthSession.update({
      where: { id },
      data: {
        status: 'FAILED',
        encryptedPayload: null,
        errorCode: code,
        errorMessage: message,
      },
    });
  }

  async completeSession(id: string): Promise<void> {
    await this.prisma.client.linkedInOAuthSession.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        encryptedPayload: null,
      },
    });
  }

  async invalidateActiveSessions(brandId: string, userId: string): Promise<void> {
    await this.prisma.client.linkedInOAuthSession.deleteMany({
      where: {
        brandId,
        userId,
        status: { in: ['PENDING', 'READY', 'FAILED'] },
      },
    });
  }

  async deleteExpired(now: Date): Promise<void> {
    await this.prisma.client.linkedInOAuthSession.deleteMany({
      where: { expiresAt: { lt: now } },
    });
  }

  private decryptPayload(encryptedPayload: string | null): {
    tokens: LinkedInTokenSet;
    organizations: readonly LinkedInOrganizationAsset[];
  } | null {
    if (encryptedPayload === null) {
      return null;
    }
    try {
      const parsed = JSON.parse(
        decrypt(encryptedPayload, this.encryptionKey),
      ) as StoredPayload;
      if (!Array.isArray(parsed.organizations)) {
        return null;
      }
      return {
        tokens: {
          accessToken: parsed.tokens.accessToken,
          refreshToken: parsed.tokens.refreshToken,
          expiresAt: toDate(parsed.tokens.expiresAt),
          refreshTokenExpiresAt: toDate(parsed.tokens.refreshTokenExpiresAt),
          scope: parsed.tokens.scope,
        },
        organizations: parsed.organizations,
      };
    } catch {
      return null;
    }
  }
}

function toDate(value: string | null): Date | null {
  return value === null ? null : new Date(value);
}

interface LinkedInOAuthSessionRow {
  readonly id: string;
  readonly brandId: string;
  readonly userId: string;
  readonly status: string;
  readonly errorCode: string | null;
  readonly errorMessage: string | null;
  readonly expiresAt: Date;
  readonly createdAt: Date;
  readonly completedAt: Date | null;
}

function toDomainSession(
  row: LinkedInOAuthSessionRow,
  organizations: readonly LinkedInOrganizationAsset[] | null,
  tokens: LinkedInTokenSet | null,
): LinkedInOAuthSession {
  return {
    id: row.id,
    brandId: row.brandId,
    userId: row.userId,
    status: toDomainStatus(row.status),
    organizations,
    tokens,
    errorCode: row.errorCode,
    errorMessage: row.errorMessage,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
    completedAt: row.completedAt,
  };
}

function toDomainStatus(value: string): LinkedInOAuthSessionStatus {
  if (
    value === 'PENDING' ||
    value === 'READY' ||
    value === 'FAILED' ||
    value === 'COMPLETED'
  ) {
    return value;
  }
  throw new Error(
    `[connected-accounts] Unknown LinkedIn OAuth session status: ${value}`,
  );
}
