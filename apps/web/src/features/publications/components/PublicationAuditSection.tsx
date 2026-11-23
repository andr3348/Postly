"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  listPublicationAudit,
  type PublicationAuditEvent,
} from "@/features/publications/api";
import { PublicationAuditTimeline } from "@/features/publications/components/PublicationAuditTimeline";

interface PublicationAuditSectionProps {
  readonly id: string;
  readonly version: number;
}

/** Sección ADMIN del detalle: consulta la bitácora inmutable de la publicación. */
export function PublicationAuditSection({
  id,
  version,
}: PublicationAuditSectionProps) {
  const [events, setEvents] = useState<PublicationAuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const fetchAudit = useCallback(
    (): Promise<PublicationAuditEvent[]> => listPublicationAudit(id),
    [id],
  );

  useEffect(() => {
    let active = true;
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    void fetchAudit()
      .then((data) => {
        if (!active || requestIdRef.current !== requestId) return;
        setEvents(data);
        setError("");
      })
      .catch((err: unknown) => {
        if (!active || requestIdRef.current !== requestId) return;
        setError(err instanceof Error ? err.message : "No se pudo cargar la bitácora.");
      })
      .finally(() => {
        if (active && requestIdRef.current === requestId) setLoading(false);
      });

    return () => {
      active = false;
      requestIdRef.current += 1;
    };
  }, [fetchAudit, version]);

  const refresh = (): void => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setLoading(true);
    setError("");
    void fetchAudit()
      .then((data) => {
        if (requestIdRef.current !== requestId) return;
        setEvents(data);
        setError("");
      })
      .catch((err: unknown) => {
        if (requestIdRef.current !== requestId) return;
        setError(err instanceof Error ? err.message : "No se pudo cargar la bitácora.");
      })
      .finally(() => {
        if (requestIdRef.current === requestId) setLoading(false);
      });
  };

  if (loading && events.length === 0) {
    return <AuditSkeleton />;
  }

  return (
    <section className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-6 shadow-xs flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[#083A3D] dark:text-white">
            Historial de auditoría
          </h2>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
            Eventos inmutables de estado, aprobación y despacho. Solo visible para administradores.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {events.length} evento(s)
          </span>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="text-xs font-medium rounded-[10px] px-3 h-[32px] text-gray-700 border border-gray-200 dark:text-gray-300 dark:border-[#2d374e] hover:bg-gray-100 dark:hover:bg-[#2d374e] disabled:opacity-50 transition-colors"
          >
            Actualizar
          </button>
        </div>
      </div>

      {error !== "" && (
        <p role="alert" className="text-sm text-red-500 font-medium">
          {error}
        </p>
      )}

      {error === "" || events.length > 0 ? (
        <PublicationAuditTimeline events={events} />
      ) : null}
    </section>
  );
}

function AuditSkeleton() {
  return (
    <section className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-6 shadow-xs">
      <div className="h-4 w-40 rounded bg-gray-100 dark:bg-slate-800 animate-pulse" />
      <div className="h-3 w-72 rounded bg-gray-100 dark:bg-slate-800 animate-pulse mt-2" />
      <div className="h-16 rounded-xl bg-gray-50 dark:bg-slate-800/60 animate-pulse mt-4" />
    </section>
  );
}
