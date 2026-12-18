"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  generateMedia,
  type AiGenerationAspectRatio,
  type AiGenerationFormat,
  type AiGenerationMediaType,
  type GenerateMediaResponse,
} from "@/features/ai/api";
import { ApiError } from "@/lib/api";
import { Select } from "@/shared/components/ui/select";

interface MediaGeneratorPanelProps {
  readonly brandId: string | null;
  readonly defaultPrompt?: string;
  readonly defaultFormat?: AiGenerationFormat;
  readonly defaultMediaType?: AiGenerationMediaType;
  readonly onGenerated: (media: GenerateMediaResponse) => void;
}

/**
 * Paso 2 del flujo: solo media. Usa el prompt sugerido por Gemini (editable) y
 * deja la URL en R2 lista para asociarla al borrador. No persiste nada.
 */
export function MediaGeneratorPanel({
  brandId,
  defaultPrompt = "",
  defaultFormat,
  defaultMediaType,
  onGenerated,
}: MediaGeneratorPanelProps) {
  const [prompt, setPrompt] = useState(defaultPrompt);
  const [format, setFormat] = useState<AiGenerationFormat | "">(
    defaultFormat ?? "",
  );
  const [mediaType, setMediaType] = useState<AiGenerationMediaType>(
    defaultMediaType ?? (defaultFormat === "REEL" ? "VIDEO" : "IMAGE"),
  );
  const [duration, setDuration] = useState(5);
  const [aspectRatio, setAspectRatio] = useState<AiGenerationAspectRatio>(
    defaultFormat === "REEL" ? "9:16" : "1:1",
  );
  const [negativePrompt, setNegativePrompt] = useState("");
  const [result, setResult] = useState<GenerateMediaResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // Invalida respuestas viejas si el panel se desmonta (cambio de marca) o si
  // se lanza otra generación antes de que termine la anterior.
  const requestIdRef = useRef(0);

  useEffect(
    () => () => {
      requestIdRef.current += 1;
    },
    [],
  );

  const reelForcesVideo = format === "REEL";
  const effectiveMediaType: AiGenerationMediaType = reelForcesVideo
    ? "VIDEO"
    : mediaType;
  const effectiveAspectRatio: AiGenerationAspectRatio = reelForcesVideo
    ? "9:16"
    : aspectRatio;

  const run = async (): Promise<void> => {
    if (brandId === null) {
      setError("Selecciona una marca en el switcher para generar la media.");
      return;
    }
    const trimmed = prompt.trim();
    if (trimmed === "") {
      setError("Escribe o ajusta el prompt de la imagen o el video.");
      return;
    }

    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setLoading(true);
    setError("");

    try {
      const media = await generateMedia({
        brandId,
        prompt: trimmed,
        mediaType: effectiveMediaType,
        ...(format === "" ? {} : { format }),
        ...(effectiveMediaType === "VIDEO"
          ? {
              aspectRatio: effectiveAspectRatio,
              duration,
              ...(negativePrompt.trim() === ""
                ? {}
                : { negativePrompt: negativePrompt.trim() }),
            }
          : {}),
      });
      if (requestIdRef.current !== requestId) return;
      setResult(media);
      onGenerated(media);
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

  return (
    <section className="rounded-[22px] border border-[#dce8e6] bg-[#f7fbfa] p-5 dark:border-[#2d374e] dark:bg-[#1d2433]">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#083A3D] text-xs font-semibold text-white dark:bg-[#7dd3c7] dark:text-[#083A3D]">
          2
        </span>
        <h2 className="text-base font-semibold text-[#083A3D] dark:text-white">
          Generar media
        </h2>
      </div>
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
        fal.ai genera la imagen o el video y se guarda en R2. El video puede
        tardar varios minutos.
      </p>
      <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
        El prompt se enriquece con el tono, la audiencia, la paleta y el estilo
        visual de la marca activa.
      </p>

      {brandId === null && (
        <p className="mt-4 rounded-[12px] border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          Selecciona una marca en el switcher para generar la media.
        </p>
      )}

      <div className="mt-4 flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-[#151717] dark:text-gray-200">
            Prompt de la media
          </span>
          <textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="Describe la imagen o el video que quieres generar…"
            rows={3}
            maxLength={5000}
            disabled={brandId === null}
            className={areaClass}
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-[#151717] dark:text-gray-200">
              Tipo de media
            </span>
            <Select
              value={reelForcesVideo ? "VIDEO" : mediaType}
              onChange={(event) =>
                setMediaType(event.target.value as AiGenerationMediaType)
              }
              disabled={brandId === null || reelForcesVideo}
            >
              <option value="IMAGE">Imagen</option>
              <option value="VIDEO">Video</option>
            </Select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-[#151717] dark:text-gray-200">
              Formato
            </span>
            <Select
              value={format}
              onChange={(event) => {
                const next = event.target.value as AiGenerationFormat | "";
                setFormat(next);
                if (next === "REEL") {
                  setMediaType("VIDEO");
                  setAspectRatio("9:16");
                } else if (format === "REEL") {
                  setAspectRatio("1:1");
                }
              }}
              disabled={brandId === null}
            >
              <option value="">General</option>
              <option value="FEED">Feed</option>
              <option value="REEL">Reel</option>
            </Select>
          </label>
        </div>

        {effectiveMediaType === "VIDEO" && (
          <div className="flex flex-col gap-3 rounded-[12px] border border-[#e3ecea] bg-white/70 p-3 dark:border-slate-700 dark:bg-[#232a3e]/60">
            <div>
              <p className="text-xs font-semibold text-[#151717] dark:text-gray-200">
                Ajustes de video
              </p>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                Más duración implica más espera y costo. Los Reels siempre usan
                9:16 vertical. El prompt negativo se suma a la dirección de arte.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-[#151717] dark:text-gray-200">
                  Duración
                </span>
                <Select
                  value={duration}
                  onChange={(event) => setDuration(Number(event.target.value))}
                  disabled={brandId === null}
                  aria-label="Duración del video"
                >
                  {VIDEO_DURATIONS.map((seconds) => (
                    <option key={seconds} value={seconds}>
                      {seconds} segundos
                    </option>
                  ))}
                </Select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-[#151717] dark:text-gray-200">
                  Relación de aspecto
                </span>
                <Select
                  value={effectiveAspectRatio}
                  onChange={(event) =>
                    setAspectRatio(
                      event.target.value as AiGenerationAspectRatio,
                    )
                  }
                  disabled={brandId === null || reelForcesVideo}
                  aria-label="Relación de aspecto del video"
                >
                  <option value="9:16">9:16 vertical (Reel)</option>
                  <option value="1:1">1:1 cuadrado</option>
                  <option value="16:9">16:9 horizontal</option>
                </Select>
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-[#151717] dark:text-gray-200">
                Prompt negativo (opcional)
              </span>
              <textarea
                value={negativePrompt}
                onChange={(event) => setNegativePrompt(event.target.value)}
                placeholder="Ej. texto, logos, manos deformes, parpadeos…"
                rows={2}
                maxLength={2500}
                disabled={brandId === null}
                className={areaClass}
              />
            </label>
          </div>
        )}

        <button
          type="button"
          onClick={() => void run()}
          disabled={loading || brandId === null}
          className={primaryButtonClass}
        >
          {loading ? "Generando media…" : "Generar media"}
        </button>
      </div>

      {error !== "" && (
        <div
          role="alert"
          className="mt-4 rounded-[12px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
        >
          <p className="font-semibold">No se pudo generar la media</p>
          <p className="mt-1 leading-relaxed">{error}</p>
        </div>
      )}

      {result !== null && (
        <div className="mt-4 flex flex-col gap-2">
          <div className="relative overflow-hidden rounded-xl border border-gray-100 bg-gray-50 dark:border-slate-700 dark:bg-[#2c364d]/50">
            {result.mediaType === "VIDEO" ? (
              <video
                src={result.url}
                controls
                className="max-h-64 w-full object-contain"
              />
            ) : (
              <Image
                src={result.url}
                alt="Media generada con IA"
                width={640}
                height={360}
                unoptimized
                className="max-h-64 w-full object-contain"
              />
            )}
          </div>
          <p className="text-[11px] text-gray-500 dark:text-gray-400">
            Lista para guardarse con el borrador · Modelo: {result.model}
          </p>
        </div>
      )}
    </section>
  );
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error
    ? error.message
    : "No se pudo generar la media.";
}

const VIDEO_DURATIONS = Array.from({ length: 13 }, (_, index) => index + 3);

const primaryButtonClass =
  "h-[40px] rounded-[10px] bg-[#083A3D] px-5 text-sm font-medium text-white transition-colors hover:bg-[#0b4b4e] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#7dd3c7] dark:text-[#083A3D] dark:hover:bg-[#a7e8dd]";

const selectClass =
  "h-[40px] w-full rounded-[10px] border-[1.5px] border-[#ecedec] bg-white px-3 text-xs text-[#151717] focus:border-[#2d79f3] focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-[#232a3e] dark:text-white";

const areaClass =
  "w-full rounded-[10px] border-[1.5px] border-[#ecedec] bg-white px-3 py-2.5 text-sm text-[#151717] placeholder:text-gray-400 focus:border-[#2d79f3] focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-[#232a3e] dark:text-white dark:placeholder:text-slate-300/80";
