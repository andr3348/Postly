import { apiJson } from "@/lib/api";

export type AiProvider = "GEMINI" | "FAL" | "R2";

/** Vista segura: nunca incluye secretos, solo flags de "configurado". */
export interface BrandAiSettings {
  readonly brandId: string;
  readonly geminiTextModel: string | null;
  readonly geminiTextFallbackModel: string | null;
  readonly falImageModel: string | null;
  readonly falVideoModel: string | null;
  readonly falPollIntervalMs: number | null;
  readonly falTimeoutMs: number | null;
  readonly r2AccountId: string | null;
  readonly r2AccessKeyId: string | null;
  readonly r2Bucket: string | null;
  readonly r2PublicBaseUrl: string | null;
  readonly r2Endpoint: string | null;
  readonly r2MaxUploadBytes: number | null;
  readonly hasGeminiApiKey: boolean;
  readonly hasFalKey: boolean;
  readonly hasR2SecretAccessKey: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * Semántica de actualización: `undefined` conserva el valor actual; `null`
 * limpia y vuelve al respaldo de entorno.
 */
export interface UpdateBrandAiSettingsPayload {
  readonly geminiApiKey?: string | null;
  readonly geminiTextModel?: string | null;
  readonly geminiTextFallbackModel?: string | null;
  readonly falKey?: string | null;
  readonly falImageModel?: string | null;
  readonly falVideoModel?: string | null;
  readonly falPollIntervalMs?: number | null;
  readonly falTimeoutMs?: number | null;
  readonly r2AccountId?: string | null;
  readonly r2AccessKeyId?: string | null;
  readonly r2SecretAccessKey?: string | null;
  readonly r2Bucket?: string | null;
  readonly r2PublicBaseUrl?: string | null;
  readonly r2Endpoint?: string | null;
  readonly r2MaxUploadBytes?: number | null;
}

export type VerifyAiProviderPayload = Omit<
  UpdateBrandAiSettingsPayload,
  "falPollIntervalMs" | "falTimeoutMs" | "r2MaxUploadBytes"
> & {
  readonly provider: AiProvider;
};

export interface VerifyAiProviderResult {
  readonly valid: true;
  readonly provider: AiProvider;
  readonly detail: string | null;
}

export async function getBrandAiSettings(
  brandId: string,
): Promise<{ settings: BrandAiSettings }> {
  return apiJson<{ settings: BrandAiSettings }>(
    `/brands/${brandId}/ai-settings`,
  );
}

export async function updateBrandAiSettings(
  brandId: string,
  payload: UpdateBrandAiSettingsPayload,
): Promise<{ settings: BrandAiSettings }> {
  return apiJson<{ settings: BrandAiSettings }>(
    `/brands/${brandId}/ai-settings`,
    { method: "PUT", data: payload },
  );
}

export async function verifyAiProvider(
  brandId: string,
  payload: VerifyAiProviderPayload,
): Promise<VerifyAiProviderResult> {
  return apiJson<VerifyAiProviderResult>(
    `/brands/${brandId}/ai-settings/verify`,
    { method: "POST", data: payload },
  );
}
