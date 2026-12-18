"use client";

import { useCallback, useEffect, useState } from "react";
import {
  listRecentAudit,
  type PublicationAuditEvent,
} from "@/features/publications/api";
import { PublicationAuditTimeline } from "@/features/publications/components/PublicationAuditTimeline";
import { useSessionUser } from "@/features/auth/session";
import { Button } from "@/shared/components/ui/button";

/**
 * Vista ADMIN `/dashboard/audit`: últimos eventos de la marca (o de todas
 * las marcas para el ADMIN bootstrap global). El backend vuelve a validar
 * el rol; esta comprobación es solo de experiencia de usuario.
 */
export function AuditLogView() {
  const user = useSessionUser();
  const [events, setEvents] = useState<PublicationAuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchEvents = useCallback(async () => {
    try {
      const data = await listRecentAudit(100);
      setEvents(data);
      setError("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "No se pudo cargar la bitácora.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role !== "ADMIN") return;
    let active = true;
    listRecentAudit(100)
      .then((data) => {
        if (!active) return;
        setEvents(data);
        setError("");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "No se pudo cargar la bitácora.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  if (user === null) {
    return (
      <section className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-6 shadow-xs">
        <div className="h-4 w-48 rounded bg-gray-100 dark:bg-slate-800 animate-pulse" />
        <div className="h-3 w-72 rounded bg-gray-100 dark:bg-slate-800 animate-pulse mt-2" />
        <div className="h-24 rounded-xl bg-gray-50 dark:bg-slate-800/60 animate-pulse mt-4" />
      </section>
    );
  }

  if (user.role !== "ADMIN") {
    return (
      <section className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-6 shadow-xs text-center">
        <p className="text-sm font-medium text-[#083A3D] dark:text-white">
          Acceso restringido
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
          La bitácora de publicaciones está reservada al rol ADMIN.
        </p>
      </section>
    );
  }

  return (
    <section className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-6 shadow-xs flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-[#083A3D] dark:text-white sm:text-xl">
            Auditoría de publicaciones
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Eventos inmutables de estado, aprobación, despacho y cierre. Solo
            ADMIN · {user.brandId === null ? "todas las marcas" : "tu marca"}.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-500 dark:text-gray-400">
            Mostrando {events.length} evento(s)
          </span>
          <Button variant="ghost" size="sm" className="border border-gray-200 dark:border-[#2d374e]"
            type="button"
            onClick={() => {
              setLoading(true);
              setError("");
              void fetchEvents();
            }}
            disabled={loading}
          >
            Actualizar
          </Button>
        </div>
      </div>

      {error !== "" && (
        <p role="alert" className="text-sm text-red-500 font-medium">
          {error}
        </p>
      )}

      {loading && events.length === 0 ? (
        <div className="flex flex-col gap-2">
          <div className="h-16 rounded-xl bg-gray-50 dark:bg-slate-800/60 animate-pulse" />
          <div className="h-16 rounded-xl bg-gray-50 dark:bg-slate-800/60 animate-pulse" />
        </div>
      ) : error === "" || events.length > 0 ? (
        <PublicationAuditTimeline events={events} showPublication />
      ) : null}
    </section>
  );
}
