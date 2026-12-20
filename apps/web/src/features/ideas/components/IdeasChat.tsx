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
import type { ChatError, ChatMessage } from "@/features/ideas/types";
import { BriefConfirmBanner } from "@/features/ideas/components/BriefConfirmBanner";
import { ChatErrorAlert } from "@/features/ideas/components/ChatErrorAlert";
import { ChatTranscript } from "@/features/ideas/components/ChatTranscript";
import { IdeasComposer } from "@/features/ideas/components/IdeasComposer";

interface IdeasChatProps {
  readonly brandId: string;
  readonly templates: readonly PromptTemplate[];
}

const MAX_HISTORY_TURNS = 12;
const MAX_HISTORY_CHARS = 3000;

/**
 * Orquestador del chat de ideación (solo `ideas[]`). La memoria es volátil:
 * vive en el estado local y se envía como `history` en cada request; nada se
 * persiste en la DB. La presentación vive en los componentes hermanos
 * (`IdeasComposer`, `ChatTranscript`, `IdeaCard`, ...): aquí solo hay estado,
 * llamadas a la API y el handoff a Publicaciones.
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
    chatStartRef.current === 0 ? 0 : Date.now() - chatStartRef.current;

  const markChatStarted = (): void => {
    if (chatStartRef.current === 0) {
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
      content:
        message.role === "assistant"
          ? assistantHistoryContent(message)
          : message.text.slice(0, MAX_HISTORY_CHARS),
    }));

  const executeGeneration = async (
    payload: GenerateTextPayload,
    userText: string,
    options: { readonly retry?: boolean } = {},
  ): Promise<void> => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setLoading(true);
    setError(null);
    setRetryPayload(null);
    setBriefRetry(null);
    setVaryRetry(null);

    let baseMessages: ChatMessage[];
    if (
      options.retry === true &&
      messages.length > 0 &&
      messages[messages.length - 1]?.role === "user"
    ) {
      // El mensaje fallido ya está en el historial visible: no duplicarlo.
      baseMessages = messages;
    } else {
      const userMessage: ChatMessage = {
        key: nextKey(),
        role: "user",
        text: userText,
      };
      baseMessages = [...messages, userMessage];
      setMessages(baseMessages);
    }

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
      const replyText = response.reply?.trim() ?? "";
      const assistantText =
        replyText !== "" ? replyText : fallbackSummary(response.ideas);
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

  const buildIdeasPayload = (
    promptText: string,
    options: { readonly excludePrevious?: boolean } = {},
  ): GenerateTextPayload => ({
    brandId,
    mode: "IDEAS",
    prompt: promptText,
    ...(platform === "" ? {} : { platform }),
    ...(format === "" ? {} : { format }),
    ...(mediaType === "" ? {} : { mediaType }),
    ...(templateId === "" ? {} : { templateId }),
    ...(options.excludePrevious === true && allIdeaTitles(messages).length > 0
      ? { excludeIdeas: allIdeaTitles(messages).slice(-30) }
      : {}),
  });

  const sendIdeasRequest = async (
    promptText: string,
    userLabel: string,
    options: { readonly excludePrevious?: boolean } = {},
  ): Promise<void> => {
    const formatError = reelError();
    if (formatError !== null) {
      setError({ message: formatError, retryable: false });
      return;
    }
    markChatStarted();
    await executeGeneration(buildIdeasPayload(promptText, options), userLabel);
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
    await sendIdeasRequest(prompt, "Dame más ideas.", {
      excludePrevious: true,
    });
  };

  /** Refinamientos guiados de un clic (deterministas, sin clasificador). */
  const runQuickRefinement = (refinement: string): void => {
    if (busy) return;
    void sendIdeasRequest(refinement, refinement);
  };

  const handleRetry = (): void => {
    if (retryPayload === null || loading) return;
    void executeGeneration(retryPayload, retryPayload.prompt, { retry: true });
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
    setRetryPayload(null);
    setBriefRetry(null);
    setVaryRetry(null);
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

  const handleDismissBrief = (): void => {
    if (busy) return;
    setPendingBrief(null);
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
    setRetryPayload(null);
    setBriefRetry(null);
    setVaryRetry(null);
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

  const canRetry =
    retryPayload !== null || briefRetry !== null || varyRetry !== null;
  const handleRetryClick = (): void => {
    if (retryPayload !== null) {
      handleRetry();
    } else if (briefRetry !== null) {
      handleBriefRetry();
    } else if (varyRetry !== null) {
      handleVaryRetry();
    }
  };
  const retryLabel =
    usingIdeaKey !== null || varyingKey !== null
      ? "Generando…"
      : loading
        ? "Reintentando…"
        : "Reintentar";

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

      <IdeasComposer
        brief={brief}
        onBriefChange={setBrief}
        templateId={templateId}
        onTemplateChange={handleTemplateChange}
        templates={templates}
        selectedTemplate={selectedTemplate}
        platform={platform}
        onPlatformChange={setPlatform}
        format={format}
        onFormatChange={setFormat}
        mediaType={mediaType}
        onMediaTypeChange={setMediaType}
        loading={loading}
        busy={busy}
        isFirstTurn={messages.length === 0}
        hasIdeas={hasIdeas}
        hasMessages={messages.length > 0}
        onSend={() => void runGeneration()}
        onMoreIdeas={() => void runMoreIdeas()}
        onReset={handleReset}
        onQuickRefinement={runQuickRefinement}
      />

      {error !== null && (
        <ChatErrorAlert
          error={error}
          canRetry={canRetry}
          retryLabel={retryLabel}
          busy={busy}
          onRetry={handleRetryClick}
        />
      )}

      {pendingBrief !== null && (
        <BriefConfirmBanner
          pendingBrief={pendingBrief}
          busy={busy}
          onConfirm={handleConfirmHandoff}
          onDismiss={handleDismissBrief}
        />
      )}

      <ChatTranscript
        messages={messages}
        busy={busy}
        usingIdeaKey={usingIdeaKey}
        varyingKey={varyingKey}
        onUseIdea={handleUseIdea}
        onVaryIdea={handleVaryIdea}
      />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#e3ecea] pt-3 text-[11px] text-gray-500 dark:border-[#2d374e] dark:text-gray-400">
        <span>
          La memoria del chat es temporal: se pierde al recargar o reiniciar.
        </span>
        {model !== null && <span>Modelo: {model}</span>}
      </div>
    </section>
  );
}

function clipHistoryText(value: string, maxLength: number): string {
  return value.length <= maxLength
    ? value
    : `${value.slice(0, Math.max(0, maxLength - 1))}…`;
}

/**
 * El historial debe incluir las tarjetas de ideas, no solo el `reply`: si el
 * usuario pide una corrección, el modelo necesita el texto que va a ajustar.
 */
function assistantHistoryContent(message: ChatMessage): string {
  const reply = message.text.trim();
  if (message.ideas === undefined || message.ideas.length === 0) {
    return (reply === "" ? "Sin respuesta." : reply).slice(0, MAX_HISTORY_CHARS);
  }
  const ideas = message.ideas
    .map((idea, index) =>
      [
        `Idea ${index + 1}: ${clipHistoryText(idea.title, 100)}`,
        `Ángulo: ${clipHistoryText(idea.angle, 140)}`,
        `Texto: ${clipHistoryText(idea.textPlan, 220)}`,
        `Media: ${clipHistoryText(idea.mediaPlan, 100)}`,
        `Fuente: ${idea.mediaSource}`,
        `Objetivo: ${clipHistoryText(idea.objective, 100)}`,
        `Formato: ${clipHistoryText(idea.suggestedFormat, 30)}`,
      ].join(" | "),
    )
    .join("\n");
  const content = reply === "" ? ideas : `${reply}\n${ideas}`;
  return content.slice(0, MAX_HISTORY_CHARS);
}

function fallbackSummary(ideas: readonly GeneratedIdea[]): string {
  if (ideas.length === 0) {
    return "Nuevas ideas generadas.";
  }
  return `Ideas: ${ideas.map((idea) => `${idea.title} — ${idea.objective}`).join(" | ")}`;
}

function toChatError(error: unknown): ChatError {
  if (error instanceof ApiError) {
    return {
      message: error.message,
      retryable:
        error.retryable ??
        (error.status === 0 || error.status === 429 || error.status >= 500),
      outOfScope:
        error.code === "AI_OUT_OF_SCOPE" ||
        error.code === "GEMINI_SAFETY_BLOCKED",
    };
  }
  return {
    message:
      error instanceof Error ? error.message : "No se pudo generar el contenido.",
    retryable: false,
  };
}
