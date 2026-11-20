import { chipClass } from "@/features/ideas/components/chat-styles";

/** Refinamientos guiados de un clic (deterministas, sin clasificador de intención). */
export const QUICK_REFINEMENTS = [
  "Más atrevidas",
  "Más formales",
  "Para LinkedIn",
  "Para TikTok",
  "Solo con foto real",
  "Enfocadas en precio",
] as const;

interface QuickRefinementsProps {
  readonly disabled: boolean;
  readonly onSelect: (refinement: string) => void;
}

export function QuickRefinements({ disabled, onSelect }: QuickRefinementsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
        Ajuste rápido:
      </span>
      {QUICK_REFINEMENTS.map((refinement) => (
        <button
          key={refinement}
          type="button"
          onClick={() => onSelect(refinement)}
          disabled={disabled}
          className={chipClass}
        >
          {refinement}
        </button>
      ))}
    </div>
  );
}
