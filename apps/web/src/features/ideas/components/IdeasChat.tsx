"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  generateText,
  type AiGenerationFormat,
  type AiGenerationMediaType,
  type AiGenerationPlatform,
  type GeneratedIdea,
  type GenerationHistoryItem,
  type GenerateTextPayload,
} from "@/features/ai/api";
import type { PromptTemplate } from "@/features/prompts/api";
import { ApiError } from "@/lib/api";
import { saveIdeaHandoff } from "@/features/ideas/handoff";

interface IdeasChatProps {
  readonly brandId: string;
  readonly templates: readonly PromptTemplate[];
}

interface ChatMessage {
  readonly key: string;
  readonly role: "user" | "assistant";
  readonly text: string;
  readonly ideas?: readonly GeneratedIdea[];
}

interface ChatError {
  readonly message: string;
  readonly retryable: boolean;
}

const MAX_HISTORY_TURNS = 12;
const MAX_HISTORY_CHARS = 2000;

/**
 * Chat de ideación (solo `ideas[]`). La memoria es volátil: vive en el estado
 * local y se envía como `history` en cada request; nada se persiste en la DB.
 * Elegir una idea redirige a `/dashboard/publications/new` con handoff en
 * `sessionStorage` (autocompleta el Paso 1, sin copiar/pegar).
 */
export function IdeasChat({ brandId, templates }: IdeasChatProps) {
  const router = useRouter();
  const [brief, setBrief] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [platform, setPlatform] = useState<AiGenerationPlatform | "">("");
  const [format, setFormat] = useState<AiGenerationFormat | "">("");
  const [mediaType, setMediaType] = useState<AiGenerationMediaType | "">("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [usingIdeaKey, setUsingIdeaKey] = useState<string | null>(null);
  const [error, setError] = useState<ChatError | null>(null);
  const [retryPayload, setRetryPayload] = useState<GenerateTextPayload | null>(
    null,
  );
  const [briefRetry, setBriefRetry] = useState<{
    readonly payload: GenerateTextPayload;
    readonly idea: GeneratedIdea;
  } | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const messageIdRef = useRef(0);
  const requestIdRef = useRef(0);

  const nextKey = (): string => {
    messageIdRef.current += 1;
    return `msg-${messageIdRef.current}`;
  };

  const allIdeaTitles = (list: readonly ChatMessage[]): string[] =>
    list.flatMap((message) =>
      message.ideas === undefined
        ? []
        : message.ideas.map((idea) => idea.title),
    );

  const buildHistory = (
    list: readonly ChatMessage[],
  ): GenerationHistoryItem[] =>
    list.slice(-MAX_HISTORY_TURNS).map((message) => ({
      role: message.role,
      content: message.text.slice(0, MAX_HISTORY_CHARS),
    }));

  const executeGeneration = async (
    payload: GenerateTextPayload,
    userText: string,
  ): Promise<void> => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setLoading(true);
    setError(null);
    setRetryPayload(null);

    const userMessage: ChatMessage = {
      key: nextKey(),
      role: "user",
      text: userText,
    };
    const baseMessages = [...messages, userMessage];
    setMessages(baseMessages);

    try {
      const response = await generateText({
        ...payload,
        history:
          baseMessages.length <= 1
            ? undefined
            : buildHistory(baseMessages.slice(0, -1)),
      });
      if (requestIdRef.current !== requestId) return;
      setModel(response.model);
      const summary = response.ideas
        .map((idea) => `${idea.title} — ${idea.hook}`)
        .join(" | ");
      setMessages([
        ...baseMessages,
        {
          key: nextKey(),
          role: "assistant",
          text:
            summary === "" ? "Nuevas ideas generadas." : `Ideas: ${summary}`,
          ideas: response.ideas,
        },
      ]);
    } catch (err: unknown) {
      if (requestIdRef.current !== requestId) return;
      const panelError = toChatError(err);
      setError(panelError);
      if (panelError.retryable) {
        setRetryPayload({ ...payload });
      }
      // Mantiene el mensaje del usuario para conservar el contexto visible.
    } finally {
      if (requestIdRef.current === requestId) {
        setLoading(false);
      }
    }
  };

  const runGeneration = async (): Promise<void> => {
    const prompt = brief.trim();
    if (prompt === "") {
      setError({
        message: "Escribe una idea inicial o elige una plantilla para empezar.",
        retryable: false,
      });
      return;
    }
    if (format === "REEL" && platform !== "FACEBOOK" && platform !== "INSTAGRAM") {
      setError({
        message: "Los reels solo aplican a Facebook e Instagram.",
        retryable: false,
      });
      return;
    }

    await executeGeneration(
      {
        brandId,
        mode: "IDEAS",
        prompt,
        ...(platform === "" ? {} : { platform }),
        ...(format === "" ? {} : { format }),
        ...(mediaType === "" ? {} : { mediaType }),
        ...(templateId === "" ? {} : { templateId }),
        ...(allIdeaTitles(messages).length === 0
          ? {}
          : {
              excludeIdeas: allIdeaTitles(messages).slice(-30),
            }),
      },
      prompt,
    );
  };

  const runMoreIdeas = async (): Promise<void> => {
    const prompt =
      brief.trim() === ""
        ? "Genera más ideas distintas sobre lo anterior."
        : brief.trim();
    if (format === "REEL" && platform !== "FACEBOOK" && platform !== "INSTAGRAM") {
      setError({
        message: "Los reels solo aplican a Facebook e Instagram.",
        retryable: false,
      });
      return;
    }

    await executeGeneration(
      {
        brandId,
        mode: "IDEAS",
        prompt,
        ...(platform === "" ? {} : { platform }),
        ...(format === "" ? {} : { format }),
        ...(mediaType === "" ? {} : { mediaType }),
        ...(templateId === "" ? {} : { templateId }),
        excludeIdeas: allIdeaTitles(messages).slice(-30),
      },
      "Dame más ideas.",
    );
  };

  const handleRetry = (): void => {
    if (retryPayload === null || loading) return;
    void executeGeneration(retryPayload, retryPayload.prompt);
  };

  const handleReset = (): void => {
    requestIdRef.current += 1;
    setMessages([]);
    setError(null);
    setRetryPayload(null);
    setBriefRetry(null);
    setLoading(false);
  };

  const handleTemplateChange = (nextId: string): void => {
    setTemplateId(nextId);
    const template = templates.find((entry) => entry.id === nextId);
    if (template === undefined) return;
    if (template.defaultPlatform !== null) setPlatform(template.defaultPlatform);
    if (template.defaultFormat !== null) setFormat(template.defaultFormat);
    if (template.defaultMediaType !== null) {
      setMediaType(template.defaultMediaType);
    }
  };

  /**
   * Genera con IA el prompt de texto de la idea elegida (a partir de la idea
   * + lo pedido en el chat) y redirige a Nueva publicación con el brief
   * prellenado. No se corta-pega la tarjeta.
   */
  const runBrief = async (
    payload: GenerateTextPayload,
    idea: GeneratedIdea,
  ): Promise<void> => {
    setUsingIdeaKey(idea.title);
    setError(null);
    try {
      const response = await generateText(payload);
      const brief = response.brief?.trim() ?? "";
      if (brief === "") {
        throw new Error("La IA no devolvió un brief válido. Vuelve a intentarlo.");
      }
      const effectiveFormat: AiGenerationFormat | "" =
        payload.format !== undefined
          ? payload.format
          : idea.suggestedFormat === "REEL" || idea.suggestedFormat === "FEED"
            ? idea.suggestedFormat
            : "";
      saveIdeaHandoff({
        brandId,
        brief,
        templateId,
        platform,
        format: effectiveFormat,
        mediaType,
      });
      router.push("/dashboard/publications/new?idea=1");
    } catch (err: unknown) {
      const panelError = toChatError(err);
      setError(panelError);
      if (panelError.retryable) {
        setBriefRetry({ payload, idea });
      }
    } finally {
      setUsingIdeaKey(null);
    }
  };

  const handleBriefRetry = (): void => {
    if (briefRetry === null || loading || usingIdeaKey !== null) return;
    void runBrief(briefRetry.payload, briefRetry.idea);
  };

  const handleUseIdea = (idea: GeneratedIdea): void => {
    if (usingIdeaKey !== null || loading) return;
    setBriefRetry(null);
    const payload: GenerateTextPayload = {
      brandId,
      mode: "BRIEF",
      prompt: `Elabora el brief de publicación para la idea elegida: "${idea.title}". Ángulo: ${idea.angle}. Hook: ${idea.hook}. Por qué funciona: ${idea.whyItWorks}.`,
      ...(platform === "" ? {} : { platform }),
      ...(format === "" ? {} : { format }),
      ...(mediaType === "" ? {} : { mediaType }),
      ...(templateId === "" ? {} : { templateId }),
      ...(messages.length === 0
        ? {}
        : { history: buildHistory(messages) }),
    };
    void runBrief(payload, idea);
  };

  const selectedTemplate =
    templates.find((entry) => entry.id === templateId) ?? null;
  const hasIdeas = messages.some(
    (message) => message.ideas !== undefined && message.ideas.length > 0,
  );

  return (
    <section className="rounded-[22px] border border-[#dce8e6] bg-[#f7fbfa] p-5 dark:border-[#2d374e] dark:bg-[#1d2433]">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-[#083A3D] dark:text-white">
            Chat de ideas
          </h2>
          <span className="rounded-full bg-[#e5f4ef] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#0f766e] dark:bg-[#123a3a] dark:text-[#7dd3c7]">
            Gemini
          </span>
        </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Pide ideas con el tono de la marca, corrígelas en el chat y cuando
            una te convenza úsala: la IA redacta el brief y se autocompleta en
            Nueva publicación. Nada se guarda hasta crear el borrador.
          </p>
      </div>

      <div className="mt-4 flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-[#151717] dark:text-gray-200">
            Plantilla de contenido (opcional)
          </span>
          <select
            value={templateId}
            onChange={(event) => handleTemplateChange(event.target.value)}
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
              setPlatform(event.target.value as AiGenerationPlatform | "")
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
              setFormat(event.target.value as AiGenerationFormat | "")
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
              setMediaType(event.target.value as AiGenerationMediaType | "")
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
            {messages.length === 0
              ? "¿Sobre qué quieres ideas?"
              : "Pide una corrección o más ideas"}
          </span>
          <textarea
            value={brief}
            onChange={(event) => setBrief(event.target.value)}
            placeholder={
              messages.length === 0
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
            onClick={() => void runGeneration()}
            disabled={loading}
            className={primaryButtonClass}
          >
            {loading
              ? "Generando…"
              : messages.length === 0
                ? "Generar ideas"
                : "Enviar"}
          </button>
          {hasIdeas && (
            <button
              type="button"
              onClick={() => void runMoreIdeas()}
              disabled={loading}
              className={secondaryButtonClass}
            >
              Más ideas
            </button>
          )}
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleReset}
              disabled={loading}
              className={secondaryButtonClass}
            >
              Reiniciar chat
            </button>
          )}
        </div>
      </div>

      {error !== null && (
        <div
          role="alert"
          className="mt-4 rounded-[12px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
        >
          <p className="font-semibold">No se pudo generar el contenido</p>
          <p className="mt-1 leading-relaxed">{error.message}</p>
          {error.retryable && (retryPayload !== null || briefRetry !== null) && (
            <button
              type="button"
              onClick={retryPayload !== null ? handleRetry : handleBriefRetry}
              disabled={loading || usingIdeaKey !== null}
              className={`${primaryButtonSmallClass} mt-2`}
            >
              {usingIdeaKey !== null
                ? "Generando prompt…"
                : loading
                  ? "Reintentando…"
                  : "Reintentar"}
            </button>
          )}
        </div>
      )}

      {messages.length > 0 && (
        <div className="mt-5 flex flex-col gap-3">
          {messages.map((message) =>
            message.role === "user" ? (
              <div key={message.key} className="flex justify-end">
                <p className="max-w-[85%] rounded-[16px] bg-[#083A3D] px-4 py-2.5 text-xs leading-relaxed text-white dark:bg-[#7dd3c7] dark:text-[#083A3D]">
                  {message.text}
                </p>
              </div>
            ) : (
              <div key={message.key} className="flex flex-col gap-3">
                {message.ideas?.map((idea, index) => (
                  <article
                    key={`${idea.title}-${index}`}
                    className="flex flex-col rounded-[16px] border border-[#e3ecea] bg-white p-4 shadow-xs dark:border-[#2d374e] dark:bg-[#232a3e]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#0f766e] dark:text-[#7dd3c7]">
                        Idea
                      </span>
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600 dark:bg-[#2d374e] dark:text-gray-300">
                        {idea.suggestedFormat}
                      </span>
                    </div>
                    <h3 className="mt-2 text-sm font-semibold leading-snug text-[#151717] dark:text-white">
                      {idea.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
                      {idea.angle}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
                      <span className="font-semibold text-[#151717] dark:text-gray-100">
                        Hook:{" "}
                      </span>
                      {idea.hook}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                      <span className="font-semibold text-gray-700 dark:text-gray-200">
                        Por qué funciona:{" "}
                      </span>
                      {idea.whyItWorks}
                    </p>
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => handleUseIdea(idea)}
                        disabled={usingIdeaKey !== null || loading}
                        className={secondaryButtonClass}
                      >
                        {usingIdeaKey === idea.title
                          ? "Generando prompt…"
                          : "Usar esta idea"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ),
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#e3ecea] pt-3 text-[11px] text-gray-500 dark:border-[#2d374e] dark:text-gray-400">
        <span>
          La memoria del chat es temporal: se pierde al recargar o reiniciar.
        </span>
        {model !== null && <span>Modelo: {model}</span>}
      </div>
    </section>
  );
}

function toChatError(error: unknown): ChatError {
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
      error instanceof Error ? error.message : "No se pudo generar el contenido.",
    retryable: false,
  };
}

const primaryButtonClass =
  "h-[40px] rounded-[10px] bg-[#083A3D] px-5 text-sm font-medium text-white transition-colors hover:bg-[#0b4b4e] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#7dd3c7] dark:text-[#083A3D] dark:hover:bg-[#a7e8dd]";

const primaryButtonSmallClass =
  "h-[36px] rounded-[10px] bg-[#083A3D] px-4 text-xs font-medium text-white transition-colors hover:bg-[#0b4b4e] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#7dd3c7] dark:text-[#083A3D] dark:hover:bg-[#a7e8dd]";

const secondaryButtonClass =
  "h-[36px] rounded-[10px] border border-[#dce8e6] bg-white px-4 text-xs font-medium text-[#0f766e] transition-colors hover:bg-[#eef8f5] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#2d374e] dark:bg-[#232a3e] dark:text-[#7dd3c7] dark:hover:bg-[#2d374e]";

const selectClass =
  "h-[40px] w-full rounded-[10px] border-[1.5px] border-[#ecedec] bg-white px-3 text-xs text-[#151717] focus:border-[#2d79f3] focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-[#232a3e] dark:text-white";

const areaClass =
  "w-full rounded-[10px] border-[1.5px] border-[#ecedec] bg-white px-3 py-2.5 text-sm text-[#151717] placeholder:text-gray-400 focus:border-[#2d79f3] focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-[#232a3e] dark:text-white dark:placeholder:text-slate-300/80";
