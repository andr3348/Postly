import type {
  AiGenerationFormat,
  AiGenerationMediaType,
  AiGenerationPlatform,
} from "@/features/ai/api";
import type { PromptTemplate } from "@/features/prompts/api";
import {
  areaClass,
  primaryButtonClass,
  secondaryButtonClass,
  selectClass,
} from "@/features/ideas/components/chat-styles";
import { QuickRefinements } from "@/features/ideas/components/QuickRefinements";

interface IdeasComposerProps {
  readonly brief: string;
  readonly onBriefChange: (value: string) => void;
  readonly templateId: string;
  readonly onTemplateChange: (id: string) => void;
  readonly templates: readonly PromptTemplate[];
  readonly selectedTemplate: PromptTemplate | null;
  readonly platform: AiGenerationPlatform | "";
  readonly onPlatformChange: (value: AiGenerationPlatform | "") => void;
  readonly format: AiGenerationFormat | "";
  readonly onFormatChange: (value: AiGenerationFormat | "") => void;
  readonly mediaType: AiGenerationMediaType | "";
  readonly onMediaTypeChange: (value: AiGenerationMediaType | "") => void;
  readonly loading: boolean;
  readonly busy: boolean;
  readonly isFirstTurn: boolean;
  readonly hasIdeas: boolean;
  readonly hasMessages: boolean;
  readonly onSend: () => void;
  readonly onMoreIdeas: () => void;
  readonly onReset: () => void;
  readonly onQuickRefinement: (refinement: string) => void;
}

/**
 * Controles de entrada del chat: plantilla (con guía visible), destino,
 * brief libre, acciones y chips de refinamiento. Solo emite intenciones;
 * la orquestación vive en `IdeasChat`.
 */
export function IdeasComposer({
  brief,
  onBriefChange,
  templateId,
  onTemplateChange,
  templates,
  selectedTemplate,
  platform,
  onPlatformChange,
  format,
  onFormatChange,
  mediaType,
  onMediaTypeChange,
  loading,
  busy,
  isFirstTurn,
  hasIdeas,
  hasMessages,
  onSend,
  onMoreIdeas,
  onReset,
  onQuickRefinement,
}: IdeasComposerProps) {
  return (
    <div className="mt-4 flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className="text-sm font-semibold text-[#151717] dark:text-gray-200">
          Plantilla de contenido (opcional)
        </span>
        <select
          value={templateId}
          onChange={(event) => onTemplateChange(event.target.value)}
          className={selectClass}
        >
          <option value="">Sin plantilla: brief libre</option>
          {templates
            .filter((template) => template.isActive)
            .map((template) => (
              <option key={template.id} value={template.id}>
                {template.category} · {template.name}
              </option>
            ))}
        </select>
      </label>

      {selectedTemplate !== null && (
        <div className="rounded-[12px] border border-[#dce8e6] bg-white px-3 py-2.5 text-xs dark:border-[#2d374e] dark:bg-[#232a3e]">
          <p className="font-semibold text-[#0f766e] dark:text-[#7dd3c7]">
            {selectedTemplate.name}
          </p>
          <p className="mt-1 leading-relaxed text-gray-600 dark:text-gray-300">
            <span className="font-semibold">Texto: </span>
            {selectedTemplate.textPrompt}
          </p>
          <p className="mt-1 leading-relaxed text-gray-600 dark:text-gray-300">
            <span className="font-semibold">Media: </span>
            {selectedTemplate.mediaPrompt}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <select
          value={platform}
          onChange={(event) =>
            onPlatformChange(event.target.value as AiGenerationPlatform | "")
          }
          className={selectClass}
          aria-label="Plataforma"
        >
          <option value="">Plataforma: general</option>
          <option value="FACEBOOK">Facebook</option>
          <option value="INSTAGRAM">Instagram</option>
          <option value="LINKEDIN">LinkedIn</option>
          <option value="TIKTOK">TikTok</option>
        </select>
        <select
          value={format}
          onChange={(event) =>
            onFormatChange(event.target.value as AiGenerationFormat | "")
          }
          className={selectClass}
          aria-label="Formato"
        >
          <option value="">Formato: general</option>
          <option value="FEED">Feed</option>
          <option value="REEL">Reel</option>
        </select>
        <select
          value={format === "REEL" ? "VIDEO" : mediaType}
          onChange={(event) =>
            onMediaTypeChange(event.target.value as AiGenerationMediaType | "")
          }
          disabled={format === "REEL"}
          className={selectClass}
          aria-label="Tipo de media"
        >
          <option value="">Media: general</option>
          <option value="IMAGE">Imagen</option>
          <option value="VIDEO">Video</option>
        </select>
      </div>

      <label className="flex flex-col gap-1">
        <span className="text-sm font-semibold text-[#151717] dark:text-gray-200">
          {isFirstTurn ? "¿Sobre qué quieres ideas?" : "Pide una corrección o más ideas"}
        </span>
        <textarea
          value={brief}
          onChange={(event) => onBriefChange(event.target.value)}
          placeholder={
            isFirstTurn
              ? "Ej. Curso de marketing digital para pymes de Arequipa…"
              : "Ej. Más corta y en tono serio para LinkedIn…"
          }
          rows={3}
          maxLength={5000}
          className={areaClass}
        />
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onSend}
          disabled={busy}
          className={primaryButtonClass}
        >
          {loading ? "Generando…" : isFirstTurn ? "Generar ideas" : "Enviar"}
        </button>
        {hasIdeas && (
          <button
            type="button"
            onClick={onMoreIdeas}
            disabled={busy}
            className={secondaryButtonClass}
          >
            Más ideas
          </button>
        )}
        {hasMessages && (
          <button
            type="button"
            onClick={onReset}
            disabled={busy}
            className={secondaryButtonClass}
          >
            Reiniciar chat
          </button>
        )}
      </div>

      {hasIdeas && (
        <QuickRefinements disabled={busy} onSelect={onQuickRefinement} />
      )}
    </div>
  );
}
