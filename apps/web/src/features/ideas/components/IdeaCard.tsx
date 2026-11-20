import type { GeneratedIdea } from "@/features/ai/api";
import { secondaryButtonClass } from "@/features/ideas/components/chat-styles";

interface IdeaCardProps {
  readonly idea: GeneratedIdea;
  readonly index: number;
  readonly busy: boolean;
  readonly usingActive: boolean;
  readonly varyingActive: boolean;
  readonly onUse: () => void;
  readonly onVary: () => void;
}

/**
 * Tarjeta de mini-plan de publicación: ángulo, dirección de texto, concepto
 * visual con fuente recomendada (IA/real) y objetivo. Acciones: usar (genera
 * el brief) o variar (regenera solo esta tarjeta).
 */
export function IdeaCard({
  idea,
  index,
  busy,
  usingActive,
  varyingActive,
  onUse,
  onVary,
}: IdeaCardProps) {
  return (
    <article className="flex flex-col rounded-[16px] border border-[#e3ecea] bg-white p-4 shadow-xs dark:border-[#2d374e] dark:bg-[#232a3e]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-[#0f766e] dark:text-[#7dd3c7]">
          Idea {index + 1} · {idea.mediaSource === "AI" ? "✨ IA" : "📷 Real"}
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
          onClick={onUse}
          disabled={busy}
          className={secondaryButtonClass}
        >
          {usingActive ? "Generando prompt…" : "Usar esta idea"}
        </button>
        <button
          type="button"
          onClick={onVary}
          disabled={busy}
          className={secondaryButtonClass}
        >
          {varyingActive ? "Variando…" : "Variar"}
        </button>
      </div>
    </article>
  );
}
