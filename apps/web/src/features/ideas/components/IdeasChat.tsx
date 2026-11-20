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
import { logIdeaMetric } from "@/features/ideas/metrics";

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
 * Elegir una idea genera el brief con IA y pide confirmación antes de
 * redirigir a `/dashboard/publications/new` con handoff en `sessionStorage`
 * (autocompleta el Paso 1, sin copiar/pegar).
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
  const [varyingKey, setVaryingKey] = useState<string | null>(null);
  const [pendingBrief, setPendingBrief] = useState<{
    readonly brief: string;
    readonly ideaTitle: string;
    readonly effectiveFormat: AiGenerationFormat | "";
  } | null>(null);
  const [error, setError] = useState<ChatError | null>(null);
  const [retryPayload, setRetryPayload] = useState<GenerateTextPayload | null>(
    null,
  );
  const [briefRetry, setBriefRetry] = useState<{
    readonly payload: GenerateTextPayload;
    readonly idea: GeneratedIdea;
  } | null>(null);
  const [varyRetry, setVaryRetry] = useState<{
    readonly payload: GenerateTextPayload;
    readonly messageKey: string;
    readonly index: number;
  } | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const messageIdRef = useRef(0);
  const requestIdRef = useRef(0);
  const chatStartRef = useRef(0);

  const nextKey = (): string => {
    messageIdRef.current += 1;
    return `msg-${messageIdRef.current}`;
  };

  /** Milisegundos desde el primer envío del chat (0 si aún no empezó). */
  const elapsedSinceChatStart = (): number =>
    // Solo se invoca desde handlers/efectos (contextos impuros).
    // eslint-disable-next-line react-hooks/purity
    chatStartRef.current === 0 ? 0 : Date.now() - chatStartRef.current;

  const markChatStarted = (): void => {
    if (chatStartRef.current === 0) {
      // Solo se invoca desde handlers (contexto impuro).
      // eslint-disable-next-line react-hooks/purity
      chatStartRef.current = Date.now();
    }
  };

  /** Alguna operación de IA en curso (generar, brief o variar). */
  const busy = loading || usingIdeaKey !== null || varyingKey !== null;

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
      const reply = response.reply?.trim() ?? "";
      const fallback = response.ideas
        .map((idea) => `${idea.title} — ${idea.objective}`)
        .join(" | ");
      const assistantText =
        reply !== "" ? reply : fallback === "" ? "Nuevas ideas generadas." : `Ideas: ${fallback}`;
      setMessages([
        ...baseMessages,
        {
          key: nextKey(),
          role: "assistant",
          text: assistantText,
          ideas: response.ideas,
        },
      ]);
      logIdeaMetric("ideas_generated", brandId, elapsedSinceChatStart());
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

  /** Error de formato (REEL fuera de Meta) o null si todo está bien. */
  const reelError = (): string | null =>
    format === "REEL" && platform !== "FACEBOOK" && platform !== "INSTAGRAM"
      ? "Los reels solo aplican a Facebook e Instagram."
      : null;

  const buildIdeasPayload = (promptText: string): GenerateTextPayload => ({
    brandId,
    mode: "IDEAS",
    prompt: promptText,
    ...(platform === "" ? {} : { platform }),
    ...(format === "" ? {} : { format }),
    ...(mediaType === "" ? {} : { mediaType }),
    ...(templateId === "" ? {} : { templateId }),
    ...(allIdeaTitles(messages).length === 0
      ? {}
      : { excludeIdeas: allIdeaTitles(messages).slice(-30) }),
  });

  const sendIdeasRequest = async (
    promptText: string,
    userLabel: string,
  ): Promise<void> => {
    const formatError = reelError();
    if (formatError !== null) {
      setError({ message: formatError, retryable: false });
      return;
    }
    markChatStarted();
    await executeGeneration(buildIdeasPayload(promptText), userLabel);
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
    await sendIdeasRequest(prompt, prompt);
  };

  const runMoreIdeas = async (): Promise<void> => {
    const prompt =
      brief.trim() === ""
        ? "Genera más ideas distintas sobre lo anterior."
        : brief.trim();
    await sendIdeasRequest(prompt, "Dame más ideas.");
  };

  /** Refinamientos guiados (chips): envían un ajuste fijo como mensaje. */
  const runQuickRefinement = (refinement: string): void => {
    if (busy) return;
    void sendIdeasRequest(refinement, refinement);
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
    setVaryRetry(null);
    setPendingBrief(null);
    setLoading(false);
    chatStartRef.current = 0;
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
   * + lo pedido en el chat). Al terminar pide confirmación antes de redirigir
   * a Nueva publicación con el brief prellenado. No se corta-pega la tarjeta.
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
      setPendingBrief({ brief, ideaTitle: idea.title, effectiveFormat });
      logIdeaMetric(
        "brief_generated",
        brandId,
        elapsedSinceChatStart(),
        idea.title,
      );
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
    if (briefRetry === null || busy) return;
    void runBrief(briefRetry.payload, briefRetry.idea);
  };

  const handleUseIdea = (idea: GeneratedIdea): void => {
    if (busy) return;
    setBriefRetry(null);
    setPendingBrief(null);
    const payload: GenerateTextPayload = {
      brandId,
      mode: "BRIEF",
      prompt: `Elabora el brief de publicación para la idea elegida: "${idea.title}". Ángulo: ${idea.angle}. Plan de texto: ${idea.textPlan}. Plan de media (${idea.mediaSource === "AI" ? "generada con IA" : "foto/video real"}): ${idea.mediaPlan}. Motivo de la fuente: ${idea.mediaRationale}. Objetivo: ${idea.objective}.`,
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

  /** Confirma el brief generado y salta a Nueva publicación con el handoff. */
  const handleConfirmHandoff = (): void => {
    if (pendingBrief === null || busy) return;
    saveIdeaHandoff({
      brandId,
      brief: pendingBrief.brief,
      templateId,
      platform,
      format: pendingBrief.effectiveFormat,
      mediaType,
      chatStartedAt:
        // Handler de confirmación (contexto impuro): instante del handoff.
        // eslint-disable-next-line react-hooks/purity
        chatStartRef.current === 0 ? Date.now() : chatStartRef.current,
    });
    logIdeaMetric(
      "handoff_accepted",
      brandId,
      elapsedSinceChatStart(),
      pendingBrief.ideaTitle,
    );
    setPendingBrief(null);
    router.push("/dashboard/publications/new?idea=1");
  };

  /**
   * Regenera solo una tarjeta ("Variar esta idea") manteniendo las demás.
   * Pide una alternativa distinta con el historial como contexto y reemplaza
   * la tarjeta en su mensaje original.
   */
  const runVary = async (
    payload: GenerateTextPayload,
    messageKey: string,
    index: number,
    ideaTitle: string,
  ): Promise<void> => {
    const cardKey = `${ideaTitle}-${index}`;
    setVaryingKey(cardKey);
    setError(null);
    try {
      const response = await generateText({
        ...payload,
        history: buildHistory(messages),
      });
      const replacement = response.ideas[0];
      if (replacement === undefined) {
        throw new Error("La IA no devolvió una alternativa. Vuelve a intentarlo.");
      }
      setMessages((prev) =>
        prev.map((message) => {
          if (message.key !== messageKey || message.ideas === undefined) {
            return message;
          }
          return {
            ...message,
            ideas: message.ideas.map((item, i) =>
              i === index ? replacement : item,
            ),
          };
        }),
      );
      logIdeaMetric("ideas_generated", brandId, elapsedSinceChatStart());
    } catch (err: unknown) {
      const panelError = toChatError(err);
      setError(panelError);
      if (panelError.retryable) {
        setVaryRetry({ payload, messageKey, index });
      }
    } finally {
      setVaryingKey(null);
    }
  };

  const handleVaryRetry = (): void => {
    if (varyRetry === null || busy) return;
    const target = messages
      .find((message) => message.key === varyRetry.messageKey)
      ?.ideas?.at(varyRetry.index);
    if (target === undefined) {
      setVaryRetry(null);
      return;
    }
    void runVary(varyRetry.payload, varyRetry.messageKey, varyRetry.index, target.title);
  };

  const handleVaryIdea = (
    idea: GeneratedIdea,
    messageKey: string,
    index: number,
  ): void => {
    if (busy) return;
    setVaryRetry(null);
    const formatError = reelError();
    if (formatError !== null) {
      setError({ message: formatError, retryable: false });
      return;
    }
    markChatStarted();
    void runVary(
      {
        brandId,
        mode: "IDEAS",
        prompt: `Propón una alternativa distinta a esta idea manteniendo el tema general: "${idea.title}". Ángulo original: ${idea.angle}. Objetivo original: ${idea.objective}. La alternativa debe conservar el formato ${idea.suggestedFormat} salvo que otro convenga mejor.`,
        ...(platform === "" ? {} : { platform }),
        ...(format === "" ? {} : { format }),
        ...(mediaType === "" ? {} : { mediaType }),
        ...(templateId === "" ? {} : { templateId }),
        ...(allIdeaTitles(messages).length === 0
          ? {}
          : { excludeIdeas: allIdeaTitles(messages).slice(-30) }),
      },
      messageKey,
      index,
      idea.title,
    );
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
            una te convenza úsala: la IA redacta el brief y, si lo confirmas,
            se autocompleta en Nueva publicación. Nada se guarda hasta crear el
            borrador.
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
            disabled={busy}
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
              disabled={busy}
              className={secondaryButtonClass}
            >
              Más ideas
            </button>
          )}
      {pendingBrief !== null && (
        <div className="mt-4 rounded-[12px] border border-[#dce8e6] bg-[#eef8f5] px-3 py-2.5 text-xs text-[#083A3D] dark:border-[#2d374e] dark:bg-[#1d2433] dark:text-gray-200">
          <p className="font-semibold">
            Brief listo para “{pendingBrief.ideaTitle}”
          </p>
          <p className="mt-1 leading-relaxed text-gray-600 dark:text-gray-300">
            {pendingBrief.brief}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleConfirmHandoff}
              disabled={busy}
              className={primaryButtonSmallClass}
            >
              Ir a Nueva publicación
            </button>
            <button
              type="button"
              onClick={() => setPendingBrief(null)}
              disabled={busy}
              className={secondaryButtonClass}
            >
              Seguir chateando
            </button>
          </div>
        </div>
      )}

      {messages.length > 0 && (
            <button
              type="button"
              onClick={handleReset}
              disabled={busy}
              className={secondaryButtonClass}
            >
              Reiniciar chat
            </button>
          )}
        </div>

        {hasIdeas && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
              Ajuste rápido:
            </span>
            {QUICK_REFINEMENTS.map((refinement) => (
              <button
                key={refinement}
                type="button"
                onClick={() => runQuickRefinement(refinement)}
                disabled={busy}
                className="h-[30px] rounded-full border border-[#dce8e6] bg-white px-3 text-[11px] font-medium text-[#0f766e] transition-colors hover:bg-[#eef8f5] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#2d374e] dark:bg-[#232a3e] dark:text-[#7dd3c7] dark:hover:bg-[#2d374e]"
              >
                {refinement}
              </button>
            ))}
          </div>
        )}
      </div>

      {error !== null && (
        <div
          role="alert"
          className="mt-4 rounded-[12px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
        >
          <p className="font-semibold">No se pudo generar el contenido</p>
          <p className="mt-1 leading-relaxed">{error.message}</p>
          {error.retryable &&
            (retryPayload !== null ||
              briefRetry !== null ||
              varyRetry !== null) && (
              <button
                type="button"
                onClick={
                  retryPayload !== null
                    ? handleRetry
                    : briefRetry !== null
                      ? handleBriefRetry
                      : handleVaryRetry
                }
                disabled={busy}
                className={`${primaryButtonSmallClass} mt-2`}
              >
                {usingIdeaKey !== null || varyingKey !== null
                  ? "Generando…"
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
                        Idea · {idea.mediaSource === "AI" ? "✨ IA" : "📷 Real"}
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
                        Texto:{" "}
                      </span>
                      {idea.textPlan}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
                      <span className="font-semibold text-[#151717] dark:text-gray-100">
                        Media:{" "}
                      </span>
                      {idea.mediaPlan}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                      <span className="font-semibold text-gray-700 dark:text-gray-200">
                        Fuente ({idea.mediaSource === "AI" ? "generada con IA" : "real"}):{" "}
                      </span>
                      {idea.mediaRationale}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                      <span className="font-semibold text-gray-700 dark:text-gray-200">
                        Objetivo:{" "}
                      </span>
                      {idea.objective}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleUseIdea(idea)}
                        disabled={busy}
                        className={secondaryButtonClass}
                      >
                        {usingIdeaKey === idea.title
                          ? "Generando prompt…"
                          : "Usar esta idea"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVaryIdea(idea, message.key, index)}
                        disabled={busy}
                        className={secondaryButtonClass}
                      >
                        {varyingKey === `${idea.title}-${index}`
                          ? "Variando…"
                          : "Variar"}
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

/** Refinamientos guiados de un clic (deterministas, sin clasificador). */
const QUICK_REFINEMENTS = [
  "Más atrevidas",
  "Más formales",
  "Para LinkedIn",
  "Para TikTok",
  "Solo con foto real",
  "Enfocadas en precio",
] as const;

const primaryButtonSmallClass =
  "h-[36px] rounded-[10px] bg-[#083A3D] px-4 text-xs font-medium text-white transition-colors hover:bg-[#0b4b4e] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#7dd3c7] dark:text-[#083A3D] dark:hover:bg-[#a7e8dd]";

const secondaryButtonClass =
  "h-[36px] rounded-[10px] border border-[#dce8e6] bg-white px-4 text-xs font-medium text-[#0f766e] transition-colors hover:bg-[#eef8f5] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#2d374e] dark:bg-[#232a3e] dark:text-[#7dd3c7] dark:hover:bg-[#2d374e]";

const selectClass =
  "h-[40px] w-full rounded-[10px] border-[1.5px] border-[#ecedec] bg-white px-3 text-xs text-[#151717] focus:border-[#2d79f3] focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-[#232a3e] dark:text-white";

const areaClass =
  "w-full rounded-[10px] border-[1.5px] border-[#ecedec] bg-white px-3 py-2.5 text-sm text-[#151717] placeholder:text-gray-400 focus:border-[#2d79f3] focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-[#232a3e] dark:text-white dark:placeholder:text-slate-300/80";
