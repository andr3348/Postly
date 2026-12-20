"use client";

import { useEffect, useRef, useState } from "react";
import {
  generateCopy,
  type AiGenerationFormat,
  type AiGenerationMediaType,
  type AiGenerationPlatform,
  type GeneratedVariant,
  type GenerateCopyPayload,
} from "@/features/ai/api";
import type { PromptTemplate } from "@/features/prompts/api";
import { ApiError } from "@/lib/api";
import { Select } from "@/shared/components/ui/select";

export interface CopySelection {
  readonly variant: GeneratedVariant;
  readonly prompt: string;
  readonly model: string;
  readonly platform: AiGenerationPlatform | "";
  readonly format: AiGenerationFormat | "";
  readonly mediaType: AiGenerationMediaType | "";
  readonly templateId: string;
  readonly templateMediaPrompt: string;
}

type CopyRunMode = "fresh" | "revise" | "regenerate";

interface CopyPanelError {
  readonly message: string;
  readonly retryable: boolean;
}

interface PendingCopyRetry {
  readonly payload: GenerateCopyPayload;
  readonly mode: CopyRunMode;
  readonly feedback: string;
}

interface CopyGeneratorPanelProps {
  readonly brandId: string | null;
  readonly templates: readonly PromptTemplate[];
  readonly onSelect: (selection: CopySelection) => void;
  /** Prefill de un solo uso desde el handoff de `/dashboard/ideas`. */
  readonly initialBrief?: string;
  readonly initialTemplateId?: string;
  readonly initialPlatform?: AiGenerationPlatform | "";
  readonly initialFormat?: AiGenerationFormat | "";
  readonly initialMediaType?: AiGenerationMediaType | "";
  /** Variantes ya existentes (p. ej. el copy de un borrador en edición). */
  readonly initialVariants?: readonly GeneratedVariant[];
}

/**
 * Paso 1 del flujo: solo texto. No persiste nada; al elegir una variante el
 * formulario de la publicación se prellena con título, copy y prompt de media.
 */
export function CopyGeneratorPanel({
  brandId,
  templates,
  onSelect,
  initialBrief = "",
  initialTemplateId = "",
  initialPlatform = "",
  initialFormat = "",
  initialMediaType = "",
  initialVariants,
}: CopyGeneratorPanelProps) {
  const getInitialTemplate = (): PromptTemplate | undefined =>
    initialTemplateId === ""
      ? undefined
      : templates.find((entry) => entry.id === initialTemplateId);

  const [brief, setBrief] = useState(initialBrief);
  const [templateId, setTemplateId] = useState(initialTemplateId);
  const [platform, setPlatform] = useState<AiGenerationPlatform | "">(() => {
    if (initialPlatform !== "") return initialPlatform;
    return getInitialTemplate()?.defaultPlatform ?? "";
  });
  const [format, setFormat] = useState<AiGenerationFormat | "">(() => {
    if (initialFormat !== "") return initialFormat;
    return getInitialTemplate()?.defaultFormat ?? "";
  });
  const [mediaType, setMediaType] = useState<AiGenerationMediaType | "">(() => {
    if (initialMediaType !== "") return initialMediaType;
    return getInitialTemplate()?.defaultMediaType ?? "";
  });
  const [variants, setVariants] = useState<GeneratedVariant[]>(() => [
    ...(initialVariants ?? []),
  ]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [model, setModel] = useState("");
  const [usedPrompt, setUsedPrompt] = useState("");
  const [loadingMode, setLoadingMode] = useState<CopyRunMode | null>(null);
  const [error, setError] = useState<CopyPanelError | null>(null);
  const [feedback, setFeedback] = useState("");
  const [retry, setRetry] = useState<PendingCopyRetry | null>(null);
  // Invalida respuestas viejas si cambian los parámetros, se lanza otra
  // generación o el panel se desmonta.
  const requestIdRef = useRef(0);
  const loading = loadingMode !== null;

  useEffect(
    () => () => {
      requestIdRef.current += 1;
    },
    [],
  );

  const resetGenerated = (): void => {
    requestIdRef.current += 1;
    setVariants([]);
    setSelectedIndex(null);
    setModel("");
    setUsedPrompt("");
    setLoadingMode(null);
    setError(null);
    setFeedback("");
    setRetry(null);
  };

  const execute = async (
    payload: GenerateCopyPayload,
    mode: CopyRunMode,
    submittedFeedback: string,
  ): Promise<void> => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setLoadingMode(mode);
    setError(null);
    setRetry(null);

    try {
      const response = await generateCopy(payload);
      if (requestIdRef.current !== requestId) return;
      setVariants(response.variants);
      setSelectedIndex(null);
      setModel(response.model);
      const promptUsed = payload.prompt?.trim() ?? "";
      if (promptUsed !== "") setUsedPrompt(promptUsed);
      if (mode === "revise") setFeedback("");
    } catch (err: unknown) {
      if (requestIdRef.current !== requestId) return;
      const panelError = toPanelError(err);
      setError(panelError);
      if (panelError.retryable) {
        setRetry({ payload, mode, feedback: submittedFeedback });
      }
    } finally {
      if (requestIdRef.current === requestId) {
        setLoadingMode(null);
      }
    }
  };

  const run = (mode: CopyRunMode): void => {
    setRetry(null);
    if (brandId === null) {
      setError({
        message: "Selecciona una marca en el switcher para usar el asistente.",
        retryable: false,
      });
      return;
    }
    const prompt = brief.trim();
    const feedbackText = feedback.trim();
    if (mode === "revise" && feedbackText === "") {
      setError({
        message: "Escribe qué quieres cambiar del texto para pedir cambios.",
        retryable: false,
      });
      return;
    }
    if (mode === "fresh" && prompt === "" && templateId === "") {
      setError({
        message: "Escribe un brief o elige una plantilla para empezar.",
        retryable: false,
      });
      return;
    }
    if (
      format === "REEL" &&
      platform !== "FACEBOOK" &&
      platform !== "INSTAGRAM"
    ) {
      setError({
        message: "Los reels solo aplican a Facebook e Instagram.",
        retryable: false,
      });
      return;
    }
    if (mode !== "fresh" && variants.length === 0) {
      setError({
        message: "Genera primero un texto para poder pedir cambios.",
        retryable: false,
      });
      return;
    }

    const includePrevious = mode === "revise" || mode === "regenerate";
    const payload: GenerateCopyPayload = {
      brandId,
      ...(prompt === "" ? {} : { prompt }),
      ...(platform === "" ? {} : { platform }),
      ...(format === "" ? {} : { format }),
      ...(mediaType === "" ? {} : { mediaType }),
      ...(templateId === "" ? {} : { templateId }),
      ...(mode === "revise" ? { feedback: feedbackText } : {}),
      ...(includePrevious ? { previousVariants: variants } : {}),
    };
    void execute(payload, mode, feedbackText);
  };

  const handleRetry = (): void => {
    if (retry === null || loading) return;
    void execute(retry.payload, retry.mode, retry.feedback);
  };

  const select = (variant: GeneratedVariant, index: number): void => {
    const template = templates.find((entry) => entry.id === templateId);
    setSelectedIndex(index);
    onSelect({
      variant,
      prompt: usedPrompt,
      model,
      platform,
      format,
      mediaType,
      templateId,
      templateMediaPrompt: template?.mediaPrompt ?? "",
    });
  };

  const handleTemplateChange = (nextId: string): void => {
    resetGenerated();
    setTemplateId(nextId);
    const template = templates.find((entry) => entry.id === nextId);
    if (template === undefined) return;
    if (template.defaultPlatform !== null) setPlatform(template.defaultPlatform);
    if (template.defaultFormat !== null) setFormat(template.defaultFormat);
    if (template.defaultMediaType !== null) {
      setMediaType(template.defaultMediaType);
    }
  };

  const handlePlatformChange = (next: AiGenerationPlatform | ""): void => {
    resetGenerated();
    setPlatform(next);
  };

  const handleFormatChange = (next: AiGenerationFormat | ""): void => {
    resetGenerated();
    setFormat(next);
  };

  const handleMediaTypeChange = (next: AiGenerationMediaType | ""): void => {
    resetGenerated();
    setMediaType(next);
  };

  const selectedTemplate = templates.find((entry) => entry.id === templateId) ?? null;

  return (
    <section className="rounded-[22px] border border-[#dce8e6] bg-[#f7fbfa] p-5 dark:border-[#2d374e] dark:bg-[#1d2433]">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#083A3D] text-xs font-semibold text-white dark:bg-[#7dd3c7] dark:text-[#083A3D]">
          1
        </span>
        <h2 className="text-base font-semibold text-[#083A3D] dark:text-white">
          Generar texto
        </h2>
      </div>
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
        Gemini escribe el copy. No se guarda nada hasta crear el borrador.
      </p>

      {brandId === null && (
        <p className="mt-4 rounded-[12px] border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          Selecciona una marca en el switcher para usar el asistente.
        </p>
      )}

      <div className="mt-4 flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-[#151717] dark:text-gray-200">
            Plantilla de contenido (opcional)
          </span>
          <Select
            value={templateId}
            onChange={(event) => handleTemplateChange(event.target.value)}
            disabled={brandId === null}
          >
            <option value="">Sin plantilla: brief libre</option>
            {templates
              .filter((template) => template.isActive)
              .map((template) => (
                <option key={template.id} value={template.id}>
                  {template.category} · {template.name}
                </option>
              ))}
          </Select>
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

        <label className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-[#151717] dark:text-gray-200">
            {templateId === ""
              ? "¿Qué quieres comunicar?"
              : "Detalles adicionales (opcional)"}
          </span>
          <textarea
            value={brief}
            onChange={(event) => setBrief(event.target.value)}
            placeholder={
              templateId === ""
                ? "Ej. Curso de marketing digital para pymes de Arequipa…"
                : "Ej. Producto, oferta o fecha que quieras mencionar…"
            }
            rows={3}
            maxLength={5000}
            disabled={brandId === null}
            className={areaClass}
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-[#151717] dark:text-gray-200">
              Plataforma
            </span>
            <Select
              value={platform}
              onChange={(event) =>
                handlePlatformChange(
                  event.target.value as AiGenerationPlatform | "",
                )
              }
              disabled={brandId === null}
            >
              <option value="">General</option>
              <option value="FACEBOOK">Facebook</option>
              <option value="INSTAGRAM">Instagram</option>
              <option value="LINKEDIN">LinkedIn</option>
              <option value="TIKTOK">TikTok</option>
            </Select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-[#151717] dark:text-gray-200">
              Formato
            </span>
            <Select
              value={format}
              onChange={(event) =>
                handleFormatChange(event.target.value as AiGenerationFormat | "")
              }
              disabled={brandId === null}
            >
              <option value="">General</option>
              <option value="FEED">Feed</option>
              <option value="REEL">Reel</option>
            </Select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-[#151717] dark:text-gray-200">
              Tipo de media
            </span>
            <Select
              value={format === "REEL" ? "VIDEO" : mediaType}
              onChange={(event) =>
                handleMediaTypeChange(
                  event.target.value as AiGenerationMediaType | "",
                )
              }
              disabled={brandId === null || format === "REEL"}
            >
              <option value="">General</option>
              <option value="IMAGE">Imagen</option>
              <option value="VIDEO">Video</option>
            </Select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => run("fresh")}
            disabled={loading || brandId === null}
            className={primaryButtonClass}
          >
            {loadingMode === "fresh" ? "Generando texto…" : "Generar texto"}
          </button>
        </div>
      </div>

      {error !== null && (
        <div
          role="alert"
          className="mt-4 rounded-[12px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
        >
          <p className="font-semibold">No se pudo generar el texto</p>
          <p className="mt-1 leading-relaxed">{error.message}</p>
          {error.retryable && retry !== null && (
            <button
              type="button"
              onClick={handleRetry}
              disabled={loading}
              className={`${retryButtonClass} mt-2`}
            >
              {loading ? "Reintentando…" : "Reintentar"}
            </button>
          )}
        </div>
      )}

      {variants.length > 0 && (
        <div className="mt-5 flex flex-col gap-3">
          {variants.map((variant, index) => {
            const selected = selectedIndex === index;
            return (
              <article
                key={`${variant.title}-${index}`}
                className={`flex flex-col rounded-[16px] border bg-white p-4 shadow-xs dark:bg-[#232a3e] ${
                  selected
                    ? "border-[#083A3D] dark:border-[#7dd3c7]"
                    : "border-[#e3ecea] dark:border-[#2d374e]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="min-w-0 flex-1 text-sm font-semibold leading-snug text-[#151717] dark:text-white">
                    {variant.title}
                  </h3>
                  <button
                    type="button"
                    onClick={() => select(variant, index)}
                    className={
                      selected ? selectedButtonClass : secondaryButtonClass
                    }
                  >
                    {selected ? "Seleccionada" : "Usar este texto"}
                  </button>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-gray-600 dark:text-gray-300">
                  {variant.copy}
                </p>
                {variant.hashtags.length > 0 && (
                  <p className="mt-1 text-xs text-[#0f766e] dark:text-[#7dd3c7]">
                    {variant.hashtags.join(" ")}
                  </p>
                )}
                {variant.mediaPrompt.trim() !== "" && (
                  <p className="mt-2 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                    <span className="font-semibold text-gray-700 dark:text-gray-200">
                      Prompt de media:{" "}
                    </span>
                    {variant.mediaPrompt}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {variants.length > 0 && (
        <div className="mt-5 rounded-[16px] border border-[#dce8e6] bg-white p-4 dark:border-[#2d374e] dark:bg-[#232a3e]">
          <p className="text-sm font-semibold text-[#151717] dark:text-white">
            ¿No te gustó el texto?
          </p>
          <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
            Pide cambios sobre estas variantes o regenera alternativas distintas.
            La nueva respuesta reemplaza las variantes mostradas.
          </p>
          <label className="mt-3 flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-[#151717] dark:text-gray-200">
              ¿Qué quieres cambiar?
            </span>
            <textarea
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
              placeholder="Ej. Más corto, tono más cercano, sin mencionar precios…"
              rows={2}
              maxLength={2000}
              disabled={brandId === null || loading}
              className={areaClass}
            />
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => run("revise")}
              disabled={loading || brandId === null || feedback.trim() === ""}
              className={primaryButtonClass}
            >
              {loadingMode === "revise" ? "Aplicando cambios…" : "Pedir cambios"}
            </button>
            <button
              type="button"
              onClick={() => run("regenerate")}
              disabled={loading || brandId === null}
              className={secondaryButtonClass}
            >
              {loadingMode === "regenerate" ? "Regenerando…" : "Regenerar otras"}
            </button>
          </div>
        </div>
      )}

      {model !== "" && (
        <p className="mt-4 border-t border-[#e3ecea] pt-3 text-[11px] text-gray-500 dark:border-[#2d374e] dark:text-gray-400">
          Modelo: {model}
        </p>
      )}
    </section>
  );
}

function toPanelError(error: unknown): CopyPanelError {
  if (error instanceof ApiError) {
    return {
      message: error.message,
      retryable:
        error.retryable ??
        (error.status === 0 || error.status === 429 || error.status >= 500),
    };
  }
  return {
    message:
      error instanceof Error
        ? error.message
        : "No se pudo generar el texto.",
    retryable: false,
  };
}

const primaryButtonClass =
  "h-11 rounded-[10px] bg-[#083A3D] px-5 text-sm font-medium text-white transition-colors hover:bg-[#0b4b4e] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#7dd3c7] dark:text-[#083A3D] dark:hover:bg-[#a7e8dd]";

const secondaryButtonClass =
  "h-[32px] shrink-0 rounded-[8px] border border-[#dce8e6] bg-white px-3 text-[11px] font-medium text-[#0f766e] transition-colors hover:bg-[#eef8f5] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#2d374e] dark:bg-[#232a3e] dark:text-[#7dd3c7] dark:hover:bg-[#2d374e]";

const selectedButtonClass =
  "h-[32px] shrink-0 rounded-[8px] bg-[#083A3D] px-3 text-[11px] font-semibold text-white dark:bg-[#7dd3c7] dark:text-[#083A3D]";

const retryButtonClass =
  "h-[34px] rounded-[8px] bg-[#083A3D] px-4 text-xs font-medium text-white transition-colors hover:bg-[#0b4b4e] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#7dd3c7] dark:text-[#083A3D] dark:hover:bg-[#a7e8dd]";


const areaClass =
  "w-full rounded-[10px] border-[1.5px] border-[#ecedec] bg-white px-3 py-2.5 text-sm text-[#151717] placeholder:text-gray-400 focus:border-[#2d79f3] focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-[#232a3e] dark:text-white dark:placeholder:text-slate-300/80";
