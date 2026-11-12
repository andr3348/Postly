"use client";

import { useEffect, useRef, useState } from "react";
import {
  generateCopy,
  type AiGenerationFormat,
  type AiGenerationMediaType,
  type AiGenerationPlatform,
  type GeneratedVariant,
} from "@/features/ai/api";
import type { PromptTemplate } from "@/features/prompts/api";
import { ApiError } from "@/lib/api";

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

interface CopyGeneratorPanelProps {
  readonly brandId: string | null;
  readonly templates: readonly PromptTemplate[];
  readonly onSelect: (selection: CopySelection) => void;
}

/**
 * Paso 1 del flujo: solo texto. No persiste nada; al elegir una variante el
 * formulario de la publicación se prellena con título, copy y prompt de media.
 */
export function CopyGeneratorPanel({
  brandId,
  templates,
  onSelect,
}: CopyGeneratorPanelProps) {
  const [brief, setBrief] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [platform, setPlatform] = useState<AiGenerationPlatform | "">("");
  const [format, setFormat] = useState<AiGenerationFormat | "">("");
  const [mediaType, setMediaType] = useState<AiGenerationMediaType | "">("");
  const [variants, setVariants] = useState<GeneratedVariant[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [model, setModel] = useState("");
  const [usedPrompt, setUsedPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // Invalida respuestas viejas si cambian los parámetros, se lanza otra
  // generación o el panel se desmonta.
  const requestIdRef = useRef(0);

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
    setLoading(false);
    setError("");
  };

  const run = async (): Promise<void> => {
    if (brandId === null) {
      setError("Selecciona una marca en el switcher para usar el asistente.");
      return;
    }
    const prompt = brief.trim();
    if (prompt === "" && templateId === "") {
      setError("Escribe un brief o elige una plantilla para empezar.");
      return;
    }
    if (
      format === "REEL" &&
      platform !== "FACEBOOK" &&
      platform !== "INSTAGRAM"
    ) {
      setError("Los reels solo aplican a Facebook e Instagram.");
      return;
    }

    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setLoading(true);
    setError("");
    setVariants([]);
    setSelectedIndex(null);

    try {
      const response = await generateCopy({
        brandId,
        ...(prompt === "" ? {} : { prompt }),
        ...(platform === "" ? {} : { platform }),
        ...(format === "" ? {} : { format }),
        ...(mediaType === "" ? {} : { mediaType }),
        ...(templateId === "" ? {} : { templateId }),
      });
      if (requestIdRef.current !== requestId) return;
      setVariants(response.variants);
      setModel(response.model);
      setUsedPrompt(prompt);
    } catch (err: unknown) {
      if (requestIdRef.current === requestId) {
        setError(errorMessage(err));
      }
    } finally {
      if (requestIdRef.current === requestId) {
        setLoading(false);
      }
    }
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
    <section className="rounded-[22px] border border-border bg-muted/50 p-5 dark:border-border dark:bg-muted/60">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
          1
        </span>
        <h2 className="text-base font-semibold text-foreground">
          Generar texto
        </h2>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Gemini escribe el copy. No se guarda nada hasta crear el borrador.
      </p>

      {brandId === null && (
        <p className="mt-4 rounded-[12px] border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          Selecciona una marca en el switcher para usar el asistente.
        </p>
      )}

      <div className="mt-4 flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-foreground">
            Plantilla de contenido (opcional)
          </span>
          <select
            value={templateId}
            onChange={(event) => handleTemplateChange(event.target.value)}
            disabled={brandId === null}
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
          <div className="rounded-[12px] border border-border bg-card px-3 py-2.5 text-xs">
            <p className="font-semibold text-foreground">
              {selectedTemplate.name}
            </p>
            <p className="mt-1 leading-relaxed text-muted-foreground">
              <span className="font-semibold">Texto: </span>
              {selectedTemplate.textPrompt}
            </p>
            <p className="mt-1 leading-relaxed text-muted-foreground">
              <span className="font-semibold">Media: </span>
              {selectedTemplate.mediaPrompt}
            </p>
          </div>
        )}

        <label className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-foreground">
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

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <select
            value={platform}
            onChange={(event) =>
              handlePlatformChange(
                event.target.value as AiGenerationPlatform | "",
              )
            }
            disabled={brandId === null}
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
              handleFormatChange(event.target.value as AiGenerationFormat | "")
            }
            disabled={brandId === null}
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
              handleMediaTypeChange(
                event.target.value as AiGenerationMediaType | "",
              )
            }
            disabled={brandId === null || format === "REEL"}
            className={selectClass}
            aria-label="Tipo de media"
          >
            <option value="">Media: general</option>
            <option value="IMAGE">Imagen</option>
            <option value="VIDEO">Video</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void run()}
            disabled={loading || brandId === null}
            className={primaryButtonClass}
          >
            {loading ? "Generando texto…" : "Generar texto"}
          </button>
        </div>
      </div>

      {error !== "" && (
        <div
          role="alert"
          className="mt-4 rounded-[12px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
        >
          <p className="font-semibold">No se pudo generar el texto</p>
          <p className="mt-1 leading-relaxed">{error}</p>
        </div>
      )}

      {variants.length > 0 && (
        <div className="mt-5 flex flex-col gap-3">
          {variants.map((variant, index) => {
            const selected = selectedIndex === index;
            return (
              <article
                key={`${variant.title}-${index}`}
                className={`flex flex-col rounded-[16px] border bg-card p-4 shadow-xs ${
                  selected
                    ? "border-accent"
                    : "border-border dark:border-border"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-semibold leading-snug text-foreground">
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
                <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                  {variant.copy}
                </p>
                {variant.hashtags.length > 0 && (
                  <p className="mt-1 text-xs text-foreground">
                    {variant.hashtags.join(" ")}
                  </p>
                )}
                {variant.mediaPrompt.trim() !== "" && (
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    <span className="font-semibold text-foreground/80">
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

      {model !== "" && (
        <p className="mt-4 border-t border-border pt-3 text-[11px] text-muted-foreground dark:border-border dark:text-muted-foreground/70">
          Modelo: {model}
        </p>
      )}
    </section>
  );
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error
    ? error.message
    : "No se pudo generar el texto.";
}

const primaryButtonClass =
  "h-[40px] rounded-[10px] bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButtonClass =
  "h-[32px] shrink-0 rounded-[8px] border border-border bg-card px-3 text-[11px] font-medium text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50";

const selectedButtonClass =
  "h-[32px] shrink-0 rounded-[8px] bg-primary px-3 text-[11px] font-semibold text-primary-foreground";

const selectClass =
  "h-[40px] w-full rounded-[10px] border-[1.5px] border-border bg-card px-3 text-xs text-foreground focus:border-accent focus:ring-1 focus:ring-accent focus:outline-none disabled:opacity-50 dark:border-border dark:bg-card dark:text-foreground";

const areaClass =
  "w-full rounded-[10px] border-[1.5px] border-border bg-card px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-accent focus:ring-1 focus:ring-accent focus:outline-none disabled:opacity-50 dark:border-border dark:bg-card dark:text-foreground dark:placeholder:text-muted-foreground/70";
