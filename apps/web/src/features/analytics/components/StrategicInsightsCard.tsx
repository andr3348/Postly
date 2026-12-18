"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import {
  getAnalyticsInsightCached,
  type AnalyticsInsightResponse,
} from "@/features/analytics/api";
import { ApiError } from "@/lib/api";
import { Button } from "@/shared/components/ui/button";

interface StrategicInsightsCardProps {
  readonly brandId: string;
  /** Sin métricas no se llama a Gemini: la capa de gráficos está vacía. */
  readonly enabled: boolean;
}

/**
 * Interpretación de los gráficos con Gemini. El backend cachea por hash de
 * datos: abrir la vista no implica una llamada nueva. El botón manual fuerza
 * un análisis, con un cooldown de 10 minutos en el servidor.
 */
export function StrategicInsightsCard({
  brandId,
  enabled,
}: StrategicInsightsCardProps) {
  const [data, setData] = useState<AnalyticsInsightResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<InsightError | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    getAnalyticsInsightCached(brandId)
      .then((next) => {
        if (!cancelled) setData(next);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(toInsightError(cause));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [brandId, enabled]);

  async function refresh() {
    setRefreshing(true);
    setError(null);
    try {
      setData(await getAnalyticsInsightCached(brandId, true));
    } catch (cause: unknown) {
      setError(toInsightError(cause));
    } finally {
      setRefreshing(false);
    }
  }

  if (!enabled) return null;

  return (
    <Card className="rounded-[22px] border-[#2d79f3]/15 bg-gradient-to-br from-white via-white to-[#f3f8ff] shadow-xs dark:border-[#2d79f3]/25 dark:from-[#232a3e] dark:via-[#232a3e] dark:to-[#1f2a44] gap-3 py-5">
      <CardHeader className="px-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <CardTitle className="flex items-center gap-2 text-base font-semibold text-[#083A3D] dark:text-white">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#2d79f3]/10 text-[#2d79f3] dark:bg-[#2d79f3]/20 dark:text-[#8ab8ff]">
                <Sparkles className="h-4 w-4" />
              </span>
              Insights Estratégicos por IA
            </CardTitle>
            <CardDescription className="mt-1 text-xs">
              Gemini interpreta los gráficos de esta marca y propone acciones
              concretas.
            </CardDescription>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {data?.stale === true && (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-400">
                Datos nuevos
              </span>
            )}
            <Button variant="ghost" size="md" className="inline-flex h-auto items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-1.5 text-[11px] hover:bg-gray-50 disabled:opacity-40 dark:border-slate-600 dark:hover:bg-[#2c364d]"
              type="button"
              onClick={() => void refresh()}
              disabled={loading || refreshing}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              {refreshing ? "Actualizando…" : "Actualizar análisis"}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="px-5">
        {loading && data === null ? (
          <div
            aria-busy="true"
            aria-live="polite"
            className="flex flex-col gap-3"
          >
            <div className="h-3 w-2/3 animate-pulse rounded bg-gray-100 dark:bg-slate-700" />
            <div className="h-3 w-full animate-pulse rounded bg-gray-100 dark:bg-slate-700" />
            <div className="h-3 w-5/6 animate-pulse rounded bg-gray-100 dark:bg-slate-700" />
            <div className="mt-2 grid gap-3 md:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="h-24 animate-pulse rounded-2xl bg-gray-100 dark:bg-slate-700/70"
                />
              ))}
            </div>
            <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
              Analizando tus métricas con Gemini…
            </p>
          </div>
        ) : error !== null && data === null ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-900/60 dark:bg-amber-950/30">
            <p className="text-xs text-amber-800 dark:text-amber-300">
              {error.message}
            </p>
            {error.retryable && (
              <button
                type="button"
                onClick={() => void refresh()}
                disabled={refreshing}
                className="cursor-pointer text-xs font-semibold text-amber-800 hover:underline disabled:opacity-50 dark:text-amber-300"
              >
                Reintentar
              </button>
            )}
          </div>
        ) : data === null ? null : (
          <div className="flex flex-col gap-4">
            <div className="rounded-2xl border border-gray-100 bg-white/80 p-4 dark:border-slate-700/60 dark:bg-[#2c364d]/50">
              <p className="text-sm font-semibold text-[#083A3D] dark:text-white">
                {data.insight.headline}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
                {data.insight.summary}
              </p>
            </div>

            <ol className="grid gap-3 md:grid-cols-3">
              {data.insight.recommendations.map((recommendation, index) => (
                <li
                  key={`${index}-${recommendation}`}
                  className="rounded-2xl border border-gray-100 bg-gray-50/80 p-4 dark:border-slate-700/60 dark:bg-[#2c364d]/40"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#2d79f3]/10 text-[11px] font-bold text-[#2d79f3] dark:bg-[#2d79f3]/20 dark:text-[#8ab8ff]">
                    {index + 1}
                  </span>
                  <p className="mt-2 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
                    {recommendation}
                  </p>
                </li>
              ))}
            </ol>

            {error !== null && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
                No se pudo actualizar: {error.message}
              </p>
            )}

            {data.stale && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
                Los datos cambiaron después de este análisis. Actualízalo para
                incorporar las métricas más recientes.
              </p>
            )}

            <div className="flex flex-col items-start gap-1 border-t border-gray-100 pt-3 dark:border-slate-700/60 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
              <p className="min-w-0 text-[11px] text-gray-500 dark:text-gray-400">
                Generado el {formatGeneratedAt(data.generatedAt)} ·{" "}
                {data.cached ? "reutilizado del caché" : "recién generado"}
              </p>
              <p className="min-w-0 text-[11px] text-gray-400 dark:text-gray-500">
                Se refresca con datos nuevos (máx. cada 6 h); el botón respeta
                10 min.
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function formatGeneratedAt(value: string): string {
  return new Intl.DateTimeFormat("es", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

interface InsightError {
  readonly message: string;
  readonly retryable: boolean;
}

function toInsightError(error: unknown): InsightError {
  const message =
    error instanceof Error && error.message !== ""
      ? error.message
      : "No pudimos generar el análisis. Inténtalo de nuevo.";
  return {
    message,
    retryable: error instanceof ApiError ? (error.retryable ?? true) : true,
  };
}
