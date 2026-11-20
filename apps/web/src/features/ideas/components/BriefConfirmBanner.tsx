import type { PendingBrief } from "@/features/ideas/types";
import {
  primaryButtonSmallClass,
  secondaryButtonClass,
} from "@/features/ideas/components/chat-styles";

interface BriefConfirmBannerProps {
  readonly pendingBrief: PendingBrief;
  readonly busy: boolean;
  readonly onConfirm: () => void;
  readonly onDismiss: () => void;
}

/**
 * El brief ya está generado: muestra un resumen y pide confirmación antes de
 * saltar a Nueva publicación (la redirección abrupta se siente como error).
 */
export function BriefConfirmBanner({
  pendingBrief,
  busy,
  onConfirm,
  onDismiss,
}: BriefConfirmBannerProps) {
  return (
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
          onClick={onConfirm}
          disabled={busy}
          className={primaryButtonSmallClass}
        >
          Ir a Nueva publicación
        </button>
        <button
          type="button"
          onClick={onDismiss}
          disabled={busy}
          className={secondaryButtonClass}
        >
          Seguir chateando
        </button>
      </div>
    </div>
  );
}
