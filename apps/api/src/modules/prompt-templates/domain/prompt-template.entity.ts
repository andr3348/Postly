export type PromptTemplatePlatform =
  | 'FACEBOOK'
  | 'INSTAGRAM'
  | 'LINKEDIN'
  | 'TIKTOK';

export type PromptTemplateFormat = 'FEED' | 'REEL';

export type PromptTemplateMediaType = 'IMAGE' | 'VIDEO';

/**
 * Plantilla de prompt de una marca para un tipo de contenido.
 *
 * `textPrompt` guía a Gemini al redactar el copy y `mediaPrompt` guía el
 * prompt de imagen/video. Los defaults son sugerencias para el flujo de
 * publicación, no obligaciones.
 */
export interface PromptTemplate {
  readonly id: string;
  readonly brandId: string;
  readonly name: string;
  readonly category: string;
  readonly description: string | null;
  readonly textPrompt: string;
  readonly mediaPrompt: string;
  readonly defaultPlatform: PromptTemplatePlatform | null;
  readonly defaultFormat: PromptTemplateFormat | null;
  readonly defaultMediaType: PromptTemplateMediaType | null;
  readonly isActive: boolean;
  readonly sortOrder: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}
