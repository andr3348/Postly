import { chipClass } from "@/features/ideas/components/chat-styles";

/** Guided one-click refinements (deterministic, no intent classifier). */
export const QUICK_REFINEMENTS = [
  "Más atrevidas",
  "Más formales",
  "Más cortas",
  "Más cercanas",
  "Con material real disponible",
  "Enfocadas en comunidad",
] as const;

interface QuickRefinementsProps {
  readonly disabled: boolean;
  readonly onSelect: (refinement: string) => void;
}

export function QuickRefinements({ disabled, onSelect }: QuickRefinementsProps) {
  return (
    <div
      role="group"
      aria-labelledby="quick-refinements-label"
      className="flex flex-wrap items-center gap-2"
    >
      <span
        id="quick-refinements-label"
        className="w-full text-[11px] font-medium text-gray-500 dark:text-gray-400 sm:w-auto"
      >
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
