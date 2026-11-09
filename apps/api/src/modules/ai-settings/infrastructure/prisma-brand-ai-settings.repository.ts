import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../shared/prisma/prisma.service.js';
import { decrypt, encrypt } from '../../../shared/encryption.js';
import type { BrandAiSettingsWithSecrets } from '../domain/brand-ai-settings.entity.js';
import type {
  BrandAiSettingsRepository,
  UpdateBrandAiSettingsData,
} from '../domain/ports/brand-ai-settings.repository.js';

interface BrandAiSettingsRow {
  readonly brandId: string;
  readonly geminiApiKey: string | null;
  readonly geminiTextModel: string | null;
  readonly geminiTextFallbackModel: string | null;
  readonly falKey: string | null;
  readonly falImageModel: string | null;
  readonly falVideoModel: string | null;
  readonly falPollIntervalMs: number | null;
  readonly falTimeoutMs: number | null;
  readonly r2AccountId: string | null;
  readonly r2AccessKeyId: string | null;
  readonly r2SecretAccessKey: string | null;
  readonly r2Bucket: string | null;
  readonly r2PublicBaseUrl: string | null;
  readonly r2Endpoint: string | null;
  readonly r2MaxUploadBytes: number | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

@Injectable()
export class PrismaBrandAiSettingsRepository
  implements BrandAiSettingsRepository
{
  private readonly logger = new Logger(PrismaBrandAiSettingsRepository.name);
  private readonly encryptionKey: string;

  constructor(
    private readonly prisma: PrismaService,
    configService: ConfigService,
  ) {
    const key = configService.get<string>('ENCRYPTION_KEY');
    if (key === undefined || key === '') {
      throw new Error(
        '[ai-settings] Missing ENCRYPTION_KEY. Define it in the api environment (64 hex chars).',
      );
    }
    this.encryptionKey = key;
  }

  async findByBrandId(
    brandId: string,
  ): Promise<BrandAiSettingsWithSecrets | null> {
    const row = await this.prisma.client.brandAiSettings.findUnique({
      where: { brandId },
    });
    return row === null ? null : this.toDomain(row);
  }

  async upsert(
    brandId: string,
    data: UpdateBrandAiSettingsData,
  ): Promise<BrandAiSettingsWithSecrets> {
    const create = {
      brandId,
      geminiApiKey: this.encryptSecret(data.geminiApiKey),
      geminiTextModel: data.geminiTextModel ?? null,
      geminiTextFallbackModel: data.geminiTextFallbackModel ?? null,
      falKey: this.encryptSecret(data.falKey),
      falImageModel: data.falImageModel ?? null,
      falVideoModel: data.falVideoModel ?? null,
      falPollIntervalMs: data.falPollIntervalMs ?? null,
      falTimeoutMs: data.falTimeoutMs ?? null,
      r2AccountId: data.r2AccountId ?? null,
      r2AccessKeyId: data.r2AccessKeyId ?? null,
      r2SecretAccessKey: this.encryptSecret(data.r2SecretAccessKey),
      r2Bucket: data.r2Bucket ?? null,
      r2PublicBaseUrl: data.r2PublicBaseUrl ?? null,
      r2Endpoint: data.r2Endpoint ?? null,
      r2MaxUploadBytes: data.r2MaxUploadBytes ?? null,
    };

    // `undefined` deja el valor actual; `null` lo limpia.
    const update = {
      geminiApiKey: this.encryptSecret(data.geminiApiKey),
      geminiTextModel: data.geminiTextModel,
      geminiTextFallbackModel: data.geminiTextFallbackModel,
      falKey: this.encryptSecret(data.falKey),
      falImageModel: data.falImageModel,
      falVideoModel: data.falVideoModel,
      falPollIntervalMs: data.falPollIntervalMs,
      falTimeoutMs: data.falTimeoutMs,
      r2AccountId: data.r2AccountId,
      r2AccessKeyId: data.r2AccessKeyId,
      r2SecretAccessKey: this.encryptSecret(data.r2SecretAccessKey),
      r2Bucket: data.r2Bucket,
      r2PublicBaseUrl: data.r2PublicBaseUrl,
      r2Endpoint: data.r2Endpoint,
      r2MaxUploadBytes: data.r2MaxUploadBytes,
    };

    const row = await this.prisma.client.brandAiSettings.upsert({
      where: { brandId },
      create,
      update,
    });
    return this.toDomain(row);
  }

  private encryptSecret(
    value: string | null | undefined,
  ): string | null | undefined {
    if (value === undefined) {
      return undefined;
    }
    if (value === null) {
      return null;
    }
    return encrypt(value, this.encryptionKey);
  }

  private decryptSecret(
    value: string | null,
    field: string,
    brandId: string,
  ): string | null {
    if (value === null || value === '') {
      return null;
    }
    try {
      return decrypt(value, this.encryptionKey);
    } catch {
      this.logger.warn(
        `[ai-settings] No se pudo descifrar ${field} de la marca ${brandId}; se usará el respaldo de entorno.`,
      );
      return null;
    }
  }

  private toDomain(row: BrandAiSettingsRow): BrandAiSettingsWithSecrets {
    const geminiApiKey = this.decryptSecret(
      row.geminiApiKey,
      'geminiApiKey',
      row.brandId,
    );
    const falKey = this.decryptSecret(row.falKey, 'falKey', row.brandId);
    const r2SecretAccessKey = this.decryptSecret(
      row.r2SecretAccessKey,
      'r2SecretAccessKey',
      row.brandId,
    );

    return {
      brandId: row.brandId,
      geminiApiKey,
      geminiTextModel: row.geminiTextModel,
      geminiTextFallbackModel: row.geminiTextFallbackModel,
      falKey,
      falImageModel: row.falImageModel,
      falVideoModel: row.falVideoModel,
      falPollIntervalMs: row.falPollIntervalMs,
      falTimeoutMs: row.falTimeoutMs,
      r2AccountId: row.r2AccountId,
      r2AccessKeyId: row.r2AccessKeyId,
      r2SecretAccessKey,
      r2Bucket: row.r2Bucket,
      r2PublicBaseUrl: row.r2PublicBaseUrl,
      r2Endpoint: row.r2Endpoint,
      r2MaxUploadBytes: row.r2MaxUploadBytes,
      hasGeminiApiKey: geminiApiKey !== null,
      hasFalKey: falKey !== null,
      hasR2SecretAccessKey: r2SecretAccessKey !== null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
