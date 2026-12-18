import type { PublicationAuditAction, PublicationAuditEvent } from "@/features/publications/api";
import { PublicationStatusBadge } from "@/features/publications/components/StatusBadges";
import { formatDateTime } from "@/lib/format";

const ACTION_META: Readonly<
  Record<PublicationAuditAction, { readonly label: string; readonly className: string }>
> = {
  CREATED: {
    label: "Creada",
    className: "bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-gray-300",
  },
  SUBMITTED: {
    label: "Enviada",
    className: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400",
  },
  APPROVED: {
    label: "Aprobada",
    className: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400",
  },
  REJECTED: {
    label: "Rechazada",
    className: "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400",
  },
  RETRIED: {
    label: "Reintentada",
    className: "bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-400",
  },
  DISPATCHED: {
    label: "Despachada",
    className: "bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-400",
  },
  REPORTED: {
    label: "Reporte",
    className: "bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-400",
  },
  EXPIRED: {
    label: "Procesamiento expirado",
    className: "bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-gray-300",
  },
};

interface PublicationAuditTimelineProps {
  readonly events: readonly PublicationAuditEvent[];
  /** La vista global muestra el título de la publicación de cada evento. */
  readonly showPublication?: boolean;
}

/**
 * Línea de tiempo de la bitácora. Es solo presentacional: consulta, permisos
 * y estados de carga viven en el contenedor que la usa.
 */
export function PublicationAuditTimeline({
  events,
  showPublication = false,
}: PublicationAuditTimelineProps) {
  if (events.length === 0) {
    return (
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {showPublication
          ? "Todavía no hay eventos registrados."
          : "Todavía no hay eventos registrados para esta publicación."}
      </p>
    );
  }

  return (
    <ol className="flex flex-col gap-2">
      {events.map((event) => {
        const meta = ACTION_META[event.action] ?? {
          label: event.action,
          className: "bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-gray-300",
        };
        return (
          <li
            key={event.id}
            className="flex flex-col gap-1.5 rounded-[16px] border border-gray-100 dark:border-[#2d374e] px-3.5 py-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${meta.className}`}
              >
                {meta.label}
              </span>
              <span className="text-[11px] text-gray-500 dark:text-gray-400 shrink-0">
                {formatDateTime(event.createdAt)}
              </span>
            </div>
            {showPublication && (
              <p className="truncate text-xs font-medium text-[#083A3D] dark:text-white">
                {[event.brandName, event.publicationTitle ?? event.publicationId]
                  .filter((value): value is string => value !== null && value !== "")
                  .join(" · ")}
              </p>
            )}
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Por {event.actorName ?? "Sistema"}
            </p>
            {(event.fromStatus !== null || event.toStatus !== null) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {event.fromStatus !== null &&
                  (event.toStatus === null ||
                    event.fromStatus !== event.toStatus) && (
                    <PublicationStatusBadge status={event.fromStatus} />
                  )}
                {event.fromStatus !== null &&
                  event.toStatus !== null &&
                  event.fromStatus !== event.toStatus && (
                    <span className="text-[11px] text-gray-400 dark:text-gray-500">
                      →
                    </span>
                  )}
                {event.toStatus !== null && (
                  <PublicationStatusBadge status={event.toStatus} />
                )}
              </div>
            )}
            {event.reason !== null && event.reason !== "" && (
              <p className="text-xs text-gray-600 dark:text-gray-300">
                {event.reason}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
