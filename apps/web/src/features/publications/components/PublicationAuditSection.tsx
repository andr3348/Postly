"use client";

import { Suspense, use } from "react";
import { getPublicationAuditCached } from "@/features/publications/api";
import { PublicationAuditTimeline } from "@/features/publications/components/PublicationAuditTimeline";

interface PublicationAuditSectionProps {
  readonly id: string;
  readonly version: number;
}

/** Sección ADMIN del detalle: consulta la bitácora inmutable de la publicación. */
export function PublicationAuditSection({ id, version }: PublicationAuditSectionProps) {
  return (
    <Suspense fallback={<AuditSkeleton />}>
      <AuditInner id={id} version={version} />
    </Suspense>
  );
}

function AuditInner({ id, version }: PublicationAuditSectionProps) {
  const events = use(getPublicationAuditCached(id, version));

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
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {events.length} evento(s)
        </span>
      </div>
      <PublicationAuditTimeline events={events} />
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
