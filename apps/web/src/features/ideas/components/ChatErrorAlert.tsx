import type { ChatError } from "@/features/ideas/types";
import { primaryButtonSmallClass } from "@/features/ideas/components/chat-styles";

interface ChatErrorAlertProps {
  readonly error: ChatError;
  readonly canRetry: boolean;
  readonly retryLabel: string;
  readonly busy: boolean;
  readonly onRetry: () => void;
}

export function ChatErrorAlert({
  error,
  canRetry,
  retryLabel,
  busy,
  onRetry,
}: ChatErrorAlertProps) {
  const outOfScope = error.outOfScope === true;
  return (
    <div
      role="alert"
      className={
        outOfScope
          ? "mt-4 rounded-[12px] border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
          : "mt-4 rounded-[12px] border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
      }
    >
      <p className="font-semibold">
        {outOfScope
          ? "Fuera del alcance del asistente"
          : "No se pudo generar el contenido"}
      </p>
      <p className="mt-1 leading-relaxed">{error.message}</p>
      {error.retryable && canRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={busy}
          className={`${primaryButtonSmallClass} mt-2`}
        >
          {retryLabel}
        </button>
      )}
    </div>
  );
}
