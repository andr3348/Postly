"use client";

import { useEffect, useRef, useState } from "react";
import {
  generateCopy,
  variantToCopy,
  type GeneratedVariant,
  type GenerateCopyPayload,
} from "@/features/ai/api";
import { ApiError } from "@/lib/api";

type RefineMode = "revise" | "regenerate";

interface RefinerError {
  readonly message: string;
  readonly retryable: boolean;
}

interface PendingRetry {
  readonly payload: GenerateCopyPayload;
  readonly mode: RefineMode;
}

interface DraftCopyRefinerProps {
  readonly brandId: string;
  readonly draftTitle: string | null;
  readonly draftCopy: string;
  readonly originalPrompt: string;
  /** Devuelve el texto elegido al formulario del borrador (sin guardarlo aún). */
  readonly onApply: (text: { readonly title: string; readonly copy: string }) => void;
}

/**
 * Regeneración enfocada para un borrador existente: parte del copy actual y
 * solo pide cambios o alternativas. No muestra controles de creación (brief,
 * plantilla, plataforma, formato ni media); el resto de la vista de edición
 * conserva sus paneles y el formulario.
 */
export function DraftCopyRefiner({
  brandId,
  draftTitle,
  draftCopy,
  originalPrompt,
  onApply,
}: DraftCopyRefinerProps) {
  const [feedback, setFeedback] = useState("");
  const [previousVariants, setPreviousVariants] = useState<GeneratedVariant[]>(
    () => [
      {
        title: draftTitle?.trim() || "Borrador actual",
        copy: draftCopy,
        hashtags: [],
        cta: "",
        mediaPrompt: "",
        altText: "",
      },
    ],
  );
  const [variants, setVariants] = useState<GeneratedVariant[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [loadingMode, setLoadingMode] = useState<RefineMode | null>(null);
  const [error, setError] = useState<RefinerError | null>(null);
  const [retry, setRetry] = useState<PendingRetry | null>(null);
  const [applied, setApplied] = useState(false);
  const requestIdRef = useRef(0);
  const loading = loadingMode !== null;

  useEffect(
    () => () => {
      requestIdRef.current += 1;
    },
    [],
  );

  const execute = async (
    payload: GenerateCopyPayload,
    mode: RefineMode,
  ): Promise<void> => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setLoadingMode(mode);
    setError(null);
    setRetry(null);
    setApplied(false);

    try {
      const response = await generateCopy(payload);
      if (requestIdRef.current !== requestId) return;
      setVariants(response.variants);
      setPreviousVariants(response.variants);
      setSelectedIndex(null);
      if (mode === "revise") setFeedback("");
    } catch (err: unknown) {
      if (requestIdRef.current !== requestId) return;
      const panelError = toRefinerError(err);
      setError(panelError);
      if (panelError.retryable) {
        setRetry({ payload, mode });
      }
    } finally {
      if (requestIdRef.current === requestId) {
        setLoadingMode(null);
      }
    }
  };

  const run = (mode: RefineMode): void => {
    setRetry(null);
    const feedbackText = feedback.trim();
    if (mode === "revise" && feedbackText === "") {
      setError({
        message: "Escribe qué quieres cambiar del texto para pedir cambios.",
        retryable: false,
      });
      return;
    }
    const prompt = originalPrompt.trim();
    const payload: GenerateCopyPayload = {
      brandId,
      ...(prompt === "" ? {} : { prompt }),
      ...(mode === "revise" ? { feedback: feedbackText } : {}),
      previousVariants,
    };
    void execute(payload, mode);
  };

  const handleRetry = (): void => {
    if (retry === null || loading) return;
    void execute(retry.payload, retry.mode);
  };

  const select = (variant: GeneratedVariant, index: number): void => {
    setSelectedIndex(index);
    setApplied(true);
    onApply({ title: variant.title, copy: variantToCopy(variant) });
  };

  return (
    <section className="rounded-[22px] border border-[#dce8e6] bg-[#f7fbfa] p-5 dark:border-[#2d374e] dark:bg-[#1d2433]">
      <h2 className="text-base font-semibold text-[#083A3D] dark:text-white">
        ¿No te gusta el texto?
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
        Pide cambios sobre el texto actual del borrador o regenera alternativas.
        Al elegir una variante se copia al formulario; luego pulsa “Guardar
        cambios”.
      </p>

      <label className="mt-4 flex flex-col gap-1">
        <span className="text-sm font-semibold text-[#151717] dark:text-gray-200">
          ¿Qué quieres cambiar?
        </span>
        <textarea
          value={feedback}
          onChange={(event) => setFeedback(event.target.value)}
          placeholder="Ej. Más corto, tono más cercano, sin mencionar precios…"
          rows={2}
          maxLength={2000}
          disabled={loading}
          className={areaClass}
        />
      </label>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => run("revise")}
          disabled={loading || feedback.trim() === ""}
          className={primaryButtonClass}
        >
          {loadingMode === "revise" ? "Aplicando cambios…" : "Pedir cambios"}
        </button>
        <button
          type="button"
          onClick={() => run("regenerate")}
          disabled={loading}
          className={secondaryButtonClass}
        >
          {loadingMode === "regenerate" ? "Regenerando…" : "Regenerar"}
        </button>
      </div>

      {error !== null && (
        <div
          role="alert"
          className="mt-4 rounded-[12px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
        >
          <p className="font-semibold">No se pudo regenerar el texto</p>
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

      {applied && (
        <p className="mt-4 rounded-[12px] border border-[#bfe3d4] bg-[#eef8f5] px-3 py-2 text-xs text-[#0f766e] dark:border-[#2d5e55] dark:bg-[#123a3a] dark:text-[#7dd3c7]">
          Texto aplicado al formulario. Pulsa “Guardar cambios” para conservarlo.
        </p>
      )}

      {variants.length > 0 && (
        <div className="mt-4 flex flex-col gap-3">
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
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function toRefinerError(error: unknown): RefinerError {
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
        : "No se pudo regenerar el texto.",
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
