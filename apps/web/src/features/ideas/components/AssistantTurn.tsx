import type { GeneratedIdea } from "@/features/ai/api";
import type { ChatMessage } from "@/features/ideas/types";
import { IdeaCard } from "@/features/ideas/components/IdeaCard";

interface AssistantTurnProps {
  readonly message: ChatMessage;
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

/**
 * Turno del asistente: primero su respuesta conversacional (`reply`) y luego
 * las tarjetas del plan de publicación. Antes el `reply` se guardaba pero no
 * se mostraba.
 */
export function AssistantTurn({
  message,
  busy,
  usingIdeaKey,
  varyingKey,
  onUseIdea,
  onVaryIdea,
}: AssistantTurnProps) {
  return (
    <div className="flex flex-col gap-3">
      <p className="max-w-[95%] rounded-[16px] rounded-tl-[4px] border border-[#e3ecea] bg-white px-4 py-2.5 text-xs leading-relaxed text-gray-700 dark:border-[#2d374e] dark:bg-[#232a3e] dark:text-gray-200">
        {message.text}
      </p>
      {message.ideas?.map((idea, index) => (
        <IdeaCard
          key={`${idea.title}-${index}`}
          idea={idea}
          index={index}
          busy={busy}
          usingActive={usingIdeaKey === idea.title}
          varyingActive={varyingKey === `${idea.title}-${index}`}
          onUse={() => onUseIdea(idea)}
          onVary={() => onVaryIdea(idea, message.key, index)}
        />
      ))}
    </div>
  );
}
