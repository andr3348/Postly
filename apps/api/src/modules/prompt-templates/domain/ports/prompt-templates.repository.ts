import type {
  PromptTemplate,
  PromptTemplateFormat,
  PromptTemplateMediaType,
  PromptTemplatePlatform,
} from '../prompt-template.entity.js';

export interface CreatePromptTemplateData {
  readonly brandId: string;
  readonly name: string;
  readonly category: string;
  readonly description?: string | null;
  readonly textPrompt: string;
  readonly mediaPrompt: string;
  readonly defaultPlatform?: PromptTemplatePlatform | null;
  readonly defaultFormat?: PromptTemplateFormat | null;
  readonly defaultMediaType?: PromptTemplateMediaType | null;
  readonly isActive?: boolean;
  readonly sortOrder?: number;
}

export interface UpdatePromptTemplateData {
  readonly name?: string;
  readonly category?: string;
  readonly description?: string | null;
  readonly textPrompt?: string;
  readonly mediaPrompt?: string;
  readonly defaultPlatform?: PromptTemplatePlatform | null;
  readonly defaultFormat?: PromptTemplateFormat | null;
  readonly defaultMediaType?: PromptTemplateMediaType | null;
  readonly isActive?: boolean;
  readonly sortOrder?: number;
}

export interface PromptTemplatesRepository {
  findById(id: string): Promise<PromptTemplate | null>;
  /** Además del id, exige que la plantilla pertenezca a la marca indicada. */
  findByIdForBrand(id: string, brandId: string): Promise<PromptTemplate | null>;
  findManyByBrand(brandId: string): Promise<PromptTemplate[]>;
  countByBrand(brandId: string): Promise<number>;
  brandExists(brandId: string): Promise<boolean>;
  create(data: CreatePromptTemplateData): Promise<PromptTemplate>;
  update(id: string, data: UpdatePromptTemplateData): Promise<PromptTemplate>;
  delete(id: string): Promise<void>;
}

export const PROMPT_TEMPLATES_REPOSITORY: unique symbol = Symbol(
  'PromptTemplatesRepository',
);
