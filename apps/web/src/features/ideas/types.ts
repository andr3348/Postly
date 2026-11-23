import type {
  AiGenerationFormat,
  GeneratedIdea,
} from "@/features/ai/api";

/** Un turno del chat: mensaje del usuario o respuesta con ideas de la IA. */
export interface ChatMessage {
  readonly key: string;
  readonly role: "user" | "assistant";
  readonly text: string;
  readonly ideas?: readonly GeneratedIdea[];
}

/** Error visible del chat con su política de reintento. */
export interface ChatError {
  readonly message: string;
  readonly retryable: boolean;
  /** Refusal determinista por alcance, no un fallo técnico. */
  readonly outOfScope?: boolean;
}

/** Brief generado pendiente de confirmación antes de saltar a Publicaciones. */
export interface PendingBrief {
  readonly brief: string;
  readonly ideaTitle: string;
  readonly effectiveFormat: AiGenerationFormat | "";
}
