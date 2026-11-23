import type { Brand } from '../../../../src/modules/brand/domain/brand.entity.js';
import type { BrandsRepository } from '../../../../src/modules/brand/domain/ports/brands.repository.js';
import type { PublicationAuditEvent } from '../../../../src/modules/publications/domain/publication-audit.entity.js';
import type { PublicationAuditRepository } from '../../../../src/modules/publications/domain/ports/publication-audit.repository.js';
import type { Publication } from '../../../../src/modules/publications/domain/publication.entity.js';
import type { PublicationTarget } from '../../../../src/modules/publications/domain/target.entity.js';
import type { PublicationsRepository } from '../../../../src/modules/publications/domain/ports/publications.repository.js';
import type { PublicationTargetsRepository } from '../../../../src/modules/publications/domain/ports/publication-targets.repository.js';
import type { PublicationMetricsRepository } from '../../../../src/modules/publications/domain/ports/publication-metrics.repository.js';
import type { PromptTemplate } from '../../../../src/modules/prompt-templates/domain/prompt-template.entity.js';
import type { PromptTemplatesRepository } from '../../../../src/modules/prompt-templates/domain/ports/prompt-templates.repository.js';

const BASE_BRAND: Brand = {
  id: 'brand-1',
  name: 'Alma Quinta',
  logoUrl: null,
  websiteUrl: null,
  aiTone: 'Profesional y persuasivo',
  aiBrandVoice: null,
  aiTargetAudience: null,
  defaultHashtags: [],
  brandColors: [],
  visualStyle: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

const BASE_PUBLICATION: Publication = {
  id: 'pub-1',
  brandId: BASE_BRAND.id,
  userId: 'user-1',
  approvedById: null,
  approvedAt: null,
  originalPrompt: 'prompt',
  systemPrompt: null,
  modelText: 'manual',
  modelMedia: null,
  tokensUsed: null,
  promptTemplateId: null,
  title: 'Título base',
  copy: 'copy',
  mediaUrl: 'https://postly.test/m.jpg',
  mediaType: 'IMAGE',
  status: 'DRAFT',
  scheduledAt: null,
  dispatchedAt: null,
  dispatchAttemptId: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

export const BASE_TARGET: PublicationTarget = {
  id: 'target-1',
  publicationId: BASE_PUBLICATION.id,
  platform: 'LINKEDIN',
  format: 'FEED',
  status: 'PENDING',
  externalPostId: null,
  externalPostUrl: null,
  errorMessage: null,
  failure: null,
  retryCount: 0,
  publishedAt: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

export const MARKETING = { id: 'user-1', role: 'MARKETING' };
export const OTHER_MARKETING = { id: 'user-2', role: 'MARKETING' };
export const ADMIN = { id: 'admin-1', role: 'ADMIN' };

export const BASE_AUDIT_EVENT: PublicationAuditEvent = {
  id: 'audit-1',
  publicationId: BASE_PUBLICATION.id,
  publicationTitle: BASE_PUBLICATION.title,
  brandName: BASE_BRAND.name,
  actorUserId: ADMIN.id,
  actorName: 'Admin',
  action: 'APPROVED',
  fromStatus: 'PENDING_APPROVAL',
  toStatus: 'SCHEDULED',
  reason: 'Aprobada',
  createdAt: new Date('2026-01-02T00:00:00Z'),
};

export function stubPublicationAuditRepository(
  overrides: Partial<PublicationAuditRepository> = {},
): PublicationAuditRepository {
  return {
    listByPublication: async () => [BASE_AUDIT_EVENT],
    listRecent: async () => [BASE_AUDIT_EVENT],
    ...overrides,
  };
}

export function stubBrandsRepository(
  overrides: Partial<BrandsRepository> = {},
): BrandsRepository {
  return {
    findById: async () => BASE_BRAND,
    findAll: async () => [BASE_BRAND],
    create: async (data) => ({ ...BASE_BRAND, ...data }),
    update: async (id, data) => ({ ...BASE_BRAND, id, ...data }),
    delete: async () => {},
    ...overrides,
  };
}

export function stubPublicationsRepository(
  overrides: Partial<PublicationsRepository> = {},
): PublicationsRepository {
  return {
    findById: async () => null,
    findMany: async () => [],
    findMediaLibrary: async (query) => ({
      items: [],
      page: query.page,
      hasMore: false,
    }),
    create: async (data) => ({ ...BASE_PUBLICATION, ...data }),
    update: async (id, data) => ({ ...BASE_PUBLICATION, id, ...data }),
    findDueDispatch: async () => [],
    markProcessing: async () => true,
    findStaleProcessing: async () => [],
    countManualMedia: async () => 0,
    ...overrides,
  };
}

export function stubPublicationTargetsRepository(
  overrides: Partial<PublicationTargetsRepository> = {},
): PublicationTargetsRepository {
  return {
    findById: async () => null,
    findByPublication: async () => [],
    add: async (publicationId, platform, format) => ({
      id: 'target-1',
      publicationId,
      platform,
      format,
      status: 'PENDING',
      externalPostId: null,
      externalPostUrl: null,
      errorMessage: null,
      failure: null,
      retryCount: 0,
      publishedAt: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    }),
    updateFormat: async (id, format) => ({
      id,
      publicationId: 'pub-1',
      platform: 'LINKEDIN',
      format,
      status: 'PENDING',
      externalPostId: null,
      externalPostUrl: null,
      errorMessage: null,
      failure: null,
      retryCount: 0,
      publishedAt: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    }),
    remove: async () => true,
    updateTarget: async (id, data) => ({
      id,
      publicationId: 'pub-1',
      platform: 'LINKEDIN',
      format: 'FEED',
      status: 'PENDING',
      externalPostId: null,
      externalPostUrl: null,
      errorMessage: null,
      failure: null,
      retryCount: 0,
      publishedAt: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
      ...data,
    }),
    ...overrides,
  };
}

export function stubPublicationMetricsRepository(
  overrides: Partial<PublicationMetricsRepository> = {},
): PublicationMetricsRepository {
  return {
    record: async (targetId, snapshot) => ({
      id: 'metric-1',
      publicationTargetId: targetId,
      impressions: snapshot.impressions ?? 0,
      likes: snapshot.likes ?? 0,
      comments: snapshot.comments ?? 0,
      shares: snapshot.shares ?? 0,
      clicks: snapshot.clicks ?? 0,
      capturedAt: new Date('2026-01-02T00:00:00Z'),
    }),
    history: async () => [],
    findDueTargets: async () => [],
    ...overrides,
  };
}

export { BASE_BRAND, BASE_PUBLICATION };

export const BASE_PROMPT_TEMPLATE: PromptTemplate = {
  id: 'template-1',
  brandId: BASE_BRAND.id,
  name: 'Lanzamiento',
  category: 'Lanzamiento',
  description: null,
  textPrompt: 'Texto de prueba',
  mediaPrompt: 'Media de prueba',
  defaultPlatform: null,
  defaultFormat: 'FEED',
  defaultMediaType: 'IMAGE',
  isActive: true,
  sortOrder: 0,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

export function stubPromptTemplatesRepository(
  overrides: Partial<PromptTemplatesRepository> = {},
): PromptTemplatesRepository {
  return {
    findById: async () => BASE_PROMPT_TEMPLATE,
    findByIdForBrand: async () => BASE_PROMPT_TEMPLATE,
    findManyByBrand: async () => [BASE_PROMPT_TEMPLATE],
    countByBrand: async () => 1,
    brandExists: async () => true,
    create: async (data) => ({ ...BASE_PROMPT_TEMPLATE, ...data }),
    update: async (id, data) => ({ ...BASE_PROMPT_TEMPLATE, id, ...data }),
    delete: async () => {},
    ...overrides,
  };
}
