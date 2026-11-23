import { apiJson } from "@/lib/api";
import type {
  PublicationFormat,
  PublicationMedia,
  PublicationPlatform,
  PublicationStatus,
} from "@/features/publications/schemas";

/**
 * Capa API del feature publications. Los componentes nunca hacen `fetch`
 * crudo. Las fechas llegan como ISO strings (JSON del backend).
 */
export interface Publication {
  readonly id: string;
  readonly brandId: string;
  readonly userId: string;
  readonly approvedById: string | null;
  readonly approvedAt: string | null;
  readonly originalPrompt: string;
  readonly systemPrompt: string | null;
  readonly modelText: string;
  readonly modelMedia: string | null;
  readonly tokensUsed: number | null;
  readonly promptTemplateId: string | null;
  readonly title: string | null;
  readonly copy: string;
  readonly mediaUrl: string;
  readonly mediaType: PublicationMedia;
  readonly status: PublicationStatus;
  readonly scheduledAt: string | null;
  readonly dispatchedAt: string | null;
  readonly dispatchAttemptId: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type TargetFailureKind =
  | "AUTH"
  | "PERMISSION"
  | "RATE_LIMIT"
  | "TRANSIENT"
  | "MEDIA"
  | "CONTENT"
  | "ACCOUNT"
  | "PROVIDER_REJECTED"
  | "UNKNOWN_OUTCOME"
  | "UNKNOWN";

export interface TargetFailure {
  readonly kind: TargetFailureKind;
  readonly stage: "MEDIA_PREPARATION" | "PUBLISH";
  readonly retryable: boolean;
  readonly requiresAction: boolean;
  readonly code: number | null;
  readonly subcode: number | null;
  readonly httpStatus: number | null;
  readonly type: string | null;
  readonly isTransient: boolean | null;
  readonly message: string;
  readonly action: string;
  readonly providerMessage: string | null;
  readonly traceId: string | null;
  readonly retryAfterSeconds: number | null;
}

export type RetryablePlatform = Extract<PublicationPlatform, "FACEBOOK" | "INSTAGRAM">;

export interface PublicationTarget {
  readonly id: string;
  readonly publicationId: string;
  readonly platform: PublicationPlatform;
  readonly format: PublicationFormat;
  readonly status: "PENDING" | "SUCCESS" | "FAILED";
  readonly externalPostId: string | null;
  readonly externalPostUrl: string | null;
  readonly errorMessage: string | null;
  readonly failure: TargetFailure | null;
  readonly retryCount: number;
  readonly publishedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface TargetMetric {
  readonly id: string;
  readonly publicationTargetId: string;
  readonly impressions: number;
  readonly likes: number;
  readonly comments: number;
  readonly shares: number;
  readonly clicks: number;
  readonly capturedAt: string;
}

export type PublicationAuditAction =
  | "CREATED"
  | "SUBMITTED"
  | "APPROVED"
  | "REJECTED"
  | "RETRIED"
  | "DISPATCHED"
  | "REPORTED"
  | "EXPIRED";

/** Evento inmutable de la bitácora (actor nulo = proceso automático). */
export interface PublicationAuditEvent {
  readonly id: string;
  readonly publicationId: string;
  readonly publicationTitle: string | null;
  readonly actorUserId: string | null;
  readonly actorName: string | null;
  readonly action: PublicationAuditAction;
  readonly fromStatus: PublicationStatus | null;
  readonly toStatus: PublicationStatus | null;
  readonly reason: string | null;
  readonly createdAt: string;
}

export interface CreatePublicationPayload {
  readonly brandId: string;
  readonly originalPrompt?: string;
  readonly title?: string | null;
  readonly copy: string;
  readonly   mediaUrl: string;
  readonly mediaType?: PublicationMedia;
  readonly modelText?: string;
  readonly modelMedia?: string;
  readonly promptTemplateId?: string;
}

export interface UpdateDraftPayload {
  readonly originalPrompt?: string;
  readonly title?: string | null;
  readonly copy?: string;
  readonly mediaUrl?: string;
  readonly mediaType?: PublicationMedia;
  readonly modelMedia?: string | null;
}

export interface RecordMetricPayload {
  readonly impressions?: number;
  readonly likes?: number;
  readonly comments?: number;
  readonly shares?: number;
  readonly clicks?: number;
}

/** El listado es arreglo desnudo (sin envoltorio), como en e2e. */
export async function listPublications(filters: {
  readonly brandId: string;
  readonly status?: PublicationStatus;
}): Promise<Publication[]> {
  return apiJson<Publication[]>("/publications", {
    params: {
      brandId: filters.brandId,
      ...(filters.status !== undefined ? { status: filters.status } : {}),
    },
  });
}

export async function getPublication(id: string): Promise<Publication> {
  return apiJson<Publication>(`/publications/${id}`);
}

export async function createPublication(
  payload: CreatePublicationPayload,
): Promise<Publication> {
  return apiJson<Publication>("/publications", { method: "POST", data: payload });
}

export async function updateDraft(
  id: string,
  payload: UpdateDraftPayload,
): Promise<Publication> {
  return apiJson<Publication>(`/publications/${id}`, {
    method: "PATCH",
    data: payload,
  });
}

export async function submitPublication(id: string): Promise<Publication> {
  return apiJson<Publication>(`/publications/${id}/submit`, { method: "POST" });
}

export async function approvePublication(
  id: string,
  scheduledAt: string,
): Promise<Publication> {
  return apiJson<Publication>(`/publications/${id}/approve`, {
    method: "POST",
    data: { scheduledAt },
  });
}

/** Aprueba con fecha actual y despierta a n8n (sin payload). */
export async function publishNow(id: string): Promise<Publication> {
  return apiJson<Publication>(`/publications/${id}/publish-now`, { method: "POST" });
}

/** Reintenta solo los canales fallidos indicados (solo ADMIN). */
export async function retryPublication(
  id: string,
  platforms: readonly RetryablePlatform[],
): Promise<Publication> {
  return apiJson<Publication>(`/publications/${id}/retry`, {
    method: "POST",
    data: { platforms },
  });
}

export async function rejectPublication(id: string): Promise<Publication> {
  return apiJson<Publication>(`/publications/${id}/reject`, { method: "POST" });
}

export async function listTargets(id: string): Promise<PublicationTarget[]> {
  return apiJson<PublicationTarget[]>(`/publications/${id}/targets`);
}

/** Bitácora de una publicación (solo ADMIN). */
export async function listPublicationAudit(
  id: string,
): Promise<PublicationAuditEvent[]> {
  return apiJson<PublicationAuditEvent[]>(
    `/publications/${encodeURIComponent(id)}/audit`,
  );
}

/** Últimos eventos de la marca para `/dashboard/audit` (solo ADMIN). */
export async function listRecentAudit(
  limit = 50,
): Promise<PublicationAuditEvent[]> {
  return apiJson<PublicationAuditEvent[]>("/publications/audit", {
    params: { limit },
  });
}

export async function addTarget(
  id: string,
  platform: PublicationPlatform,
  format?: PublicationFormat,
): Promise<PublicationTarget> {
  return apiJson<PublicationTarget>(`/publications/${id}/targets`, {
    method: "POST",
    data: { platform, ...(format !== undefined ? { format } : {}) },
  });
}

export async function updateTargetFormat(
  id: string,
  platform: PublicationPlatform,
  format: PublicationFormat,
): Promise<PublicationTarget> {
  return apiJson<PublicationTarget>(
    `/publications/${id}/targets/${platform}`,
    {
      method: "PATCH",
      data: { format },
    },
  );
}

export async function removeTarget(
  id: string,
  platform: PublicationPlatform,
): Promise<void> {
  await apiJson<unknown>(`/publications/${id}/targets/${platform}`, {
    method: "DELETE",
  });
}

export async function listTargetMetrics(
  id: string,
  platform: PublicationPlatform,
): Promise<TargetMetric[]> {
  return apiJson<TargetMetric[]>(`/publications/${id}/targets/${platform}/metrics`);
}

export async function recordMetric(
  id: string,
  platform: PublicationPlatform,
  snapshot: RecordMetricPayload,
): Promise<TargetMetric> {
  return apiJson<TargetMetric>(`/publications/${id}/targets/${platform}/metrics`, {
    method: "POST",
    data: snapshot,
  });
}

/** Cachés versionadas para `use()` en componentes Suspense. */
interface CachedRead<T> {
  readonly version: number;
  readonly promise: Promise<T>;
}

const listCache = new Map<string, CachedRead<Publication[]>>();
const publicationCache = new Map<string, CachedRead<Publication>>();
const targetsCache = new Map<string, CachedRead<PublicationTarget[]>>();
const metricsCache = new Map<string, CachedRead<TargetMetric[]>>();
const auditCache = new Map<string, CachedRead<PublicationAuditEvent[]>>();

/** Bandeja por marca + estado (estado vacío = todas). */
export function getPublicationsCached(
  brandId: string,
  status: PublicationStatus | null,
  version: number,
): Promise<Publication[]> {
  const key = `${brandId}|${status ?? ""}`;
  const hit = listCache.get(key);
  if (hit !== undefined && hit.version === version) {
    return hit.promise;
  }
  const promise = listPublications({
    brandId,
    ...(status !== null ? { status } : {}),
  });
  listCache.set(key, { version, promise });
  return promise;
}

export function getPublicationCached(
  id: string,
  version: number,
): Promise<Publication> {
  const hit = publicationCache.get(id);
  if (hit !== undefined && hit.version === version) {
    return hit.promise;
  }
  const promise = getPublication(id);
  publicationCache.set(id, { version, promise });
  return promise;
}

export function getTargetsCached(
  id: string,
  version: number,
): Promise<PublicationTarget[]> {
  const hit = targetsCache.get(id);
  if (hit !== undefined && hit.version === version) {
    return hit.promise;
  }
  const promise = listTargets(id);
  targetsCache.set(id, { version, promise });
  return promise;
}

export function getTargetMetricsCached(
  id: string,
  platform: PublicationPlatform,
  version: number,
): Promise<TargetMetric[]> {
  const key = `${id}|${platform}`;
  const hit = metricsCache.get(key);
  if (hit !== undefined && hit.version === version) {
    return hit.promise;
  }
  const promise = listTargetMetrics(id, platform);
  metricsCache.set(key, { version, promise });
  return promise;
}

export function getPublicationAuditCached(
  id: string,
  version: number,
): Promise<PublicationAuditEvent[]> {
  const hit = auditCache.get(id);
  if (hit !== undefined && hit.version === version) {
    return hit.promise;
  }
  const promise = listPublicationAudit(id);
  auditCache.set(id, { version, promise });
  return promise;
}

/** Invalida toda la lectura del feature (tras cualquier mutación). */
export function invalidatePublications(): void {
  listCache.clear();
  publicationCache.clear();
  targetsCache.clear();
  metricsCache.clear();
  auditCache.clear();
}
