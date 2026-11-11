import { apiJson } from "@/lib/api";
import type {
  PublicationFormat,
  PublicationMedia,
  PublicationPlatform,
} from "@/features/publications/schemas";

export interface PromptTemplate {
  readonly id: string;
  readonly brandId: string;
  readonly name: string;
  readonly category: string;
  readonly description: string | null;
  readonly textPrompt: string;
  readonly mediaPrompt: string;
  readonly defaultPlatform: PublicationPlatform | null;
  readonly defaultFormat: PublicationFormat | null;
  readonly defaultMediaType: PublicationMedia | null;
  readonly isActive: boolean;
  readonly sortOrder: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface PromptTemplatePayload {
  readonly name: string;
  readonly category: string;
  readonly description?: string | null;
  readonly textPrompt: string;
  readonly mediaPrompt: string;
  readonly defaultPlatform?: PublicationPlatform | null;
  readonly defaultFormat?: PublicationFormat | null;
  readonly defaultMediaType?: PublicationMedia | null;
  readonly isActive?: boolean;
  readonly sortOrder?: number;
}

export interface CreatePromptTemplatePayload extends PromptTemplatePayload {
  readonly brandId: string;
}

const cache = new Map<string, Promise<PromptTemplate[]>>();

export async function listPromptTemplates(
  brandId: string,
): Promise<PromptTemplate[]> {
  return apiJson<PromptTemplate[]>("/v1/prompt-templates", {
    params: { brandId },
  });
}

/** Caché por marca para `use()` en componentes Suspense. */
export function getPromptTemplatesCached(
  brandId: string,
): Promise<PromptTemplate[]> {
  const hit = cache.get(brandId);
  if (hit !== undefined) {
    return hit;
  }
  const promise = listPromptTemplates(brandId);
  cache.set(brandId, promise);
  return promise;
}

export function invalidatePromptTemplates(brandId?: string): void {
  if (brandId === undefined) {
    cache.clear();
    return;
  }
  cache.delete(brandId);
}

export async function createPromptTemplate(
  payload: CreatePromptTemplatePayload,
): Promise<PromptTemplate> {
  return apiJson<PromptTemplate>("/v1/prompt-templates", {
    method: "POST",
    data: payload,
  });
}

export async function updatePromptTemplate(
  id: string,
  payload: PromptTemplatePayload,
): Promise<PromptTemplate> {
  return apiJson<PromptTemplate>(`/v1/prompt-templates/${id}`, {
    method: "PATCH",
    data: payload,
  });
}

export async function deletePromptTemplate(id: string): Promise<void> {
  await apiJson<unknown>(`/v1/prompt-templates/${id}`, { method: "DELETE" });
}

export async function seedDefaultPromptTemplates(
  brandId: string,
): Promise<PromptTemplate[]> {
  return apiJson<PromptTemplate[]>("/v1/prompt-templates/seed-defaults", {
    method: "POST",
    data: { brandId },
  });
}
