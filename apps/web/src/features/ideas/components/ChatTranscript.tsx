import type { GeneratedIdea } from "@/features/ai/api";
import type { ChatMessage } from "@/features/ideas/types";
import { AssistantTurn } from "@/features/ideas/components/AssistantTurn";

interface ChatTranscriptProps {
  readonly messages: readonly ChatMessage[];
  readonly busy: boolean;
  readonly usingIdeaKey: string | null;
  readonly varyingKey: string | null;
  readonly onUseIdea: (idea: GeneratedIdea) => void;
  readonly onVaryIdea: (
    idea: GeneratedIdea,
    messageKey: string,
    index: number,
  ) => void;
}

/** Historial visible del chat: burbujas del usuario y turnos del asistente. */
export function ChatTranscript({
  messages,
  busy,
  usingIdeaKey,
  varyingKey,
  onUseIdea,
  onVaryIdea,
}: ChatTranscriptProps) {
  if (messages.length === 0) {
    return null;
  }
  return (
    <div className="mt-5 flex flex-col gap-3">
      {messages.map((message) =>
        message.role === "user" ? (
          <div key={message.key} className="flex justify-end">
            <p className="max-w-[85%] rounded-[16px] bg-[#083A3D] px-4 py-2.5 text-xs leading-relaxed text-white dark:bg-[#7dd3c7] dark:text-[#083A3D]">
              {message.text}
            </p>
          </div>
        ) : (
          <AssistantTurn
            key={message.key}
            message={message}
            busy={busy}
            usingIdeaKey={usingIdeaKey}
            varyingKey={varyingKey}
            onUseIdea={onUseIdea}
            onVaryIdea={onVaryIdea}
          />
        ),
      )}
    </div>
  );
}
