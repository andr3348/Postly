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
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    getAnalyticsInsightCached(brandId)
      .then((next) => {
        if (!cancelled) setData(next);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(toMessage(cause));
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
      setError(toMessage(cause));
    } finally {
      setRefreshing(false);
    }
  }

  if (!enabled) return null;

  return (
    <Card className="rounded-3xl border-accent/25 bg-gradient-to-br from-card via-card to-accent/10 shadow-xs">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-accent/10 text-accent dark:bg-accent/20">
                <Sparkles className="h-4 w-4" />
              </span>
              Insights Estratégicos por IA
            </CardTitle>
            <CardDescription className="mt-1 text-xs">
              Gemini interpreta los gráficos de esta marca y propone acciones
              concretas.
            </CardDescription>
          </div>

          <div className="flex items-center gap-2">
            {data?.stale === true && (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-400">
                Datos nuevos
              </span>
            )}
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={loading || refreshing}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-[11px] font-semibold text-muted-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40 dark:border-border dark:text-muted-foreground dark:hover:bg-muted"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              {refreshing ? "Actualizando…" : "Actualizar análisis"}
            </button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="px-5 pb-5">
        {loading && data === null ? (
          <div
            aria-busy="true"
            aria-live="polite"
            className="flex flex-col gap-3"
          >
            <div className="h-3 w-2/3 animate-pulse rounded bg-muted dark:bg-muted" />
            <div className="h-3 w-full animate-pulse rounded bg-muted dark:bg-muted" />
            <div className="h-3 w-5/6 animate-pulse rounded bg-muted dark:bg-muted" />
            <div className="mt-2 grid gap-3 md:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="h-24 animate-pulse rounded-2xl bg-muted dark:bg-muted/70"
                />
              ))}
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Analizando tus métricas con Gemini…
            </p>
          </div>
        ) : error !== null && data === null ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-900/60 dark:bg-amber-950/30">
            <p className="text-xs text-amber-800 dark:text-amber-300">
              {error}
            </p>
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={refreshing}
              className="cursor-pointer text-xs font-semibold text-amber-800 hover:underline disabled:opacity-50 dark:text-amber-300"
            >
              Reintentar
            </button>
          </div>
        ) : data === null ? null : (
          <div className="flex flex-col gap-4">
            <div className="rounded-2xl border border-border bg-card/80 p-4 dark:border-border/60 dark:bg-muted/50">
              <p className="text-sm font-semibold text-foreground">
                {data.insight.headline}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                {data.insight.summary}
              </p>
            </div>

            <ol className="grid gap-3 md:grid-cols-3">
              {data.insight.recommendations.map((recommendation, index) => (
                <li
                  key={`${index}-${recommendation}`}
                  className="rounded-2xl border border-border bg-muted/80 p-4 dark:border-border/60 dark:bg-muted/40"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-accent/10 text-[11px] font-bold text-foreground dark:bg-accent/20">
                    {index + 1}
                  </span>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    {recommendation}
                  </p>
                </li>
              ))}
            </ol>

            {error !== null && (
              <p className="text-[11px] text-amber-700 dark:text-amber-400">
                No se pudo actualizar: {error}
              </p>
            )}

            {data.stale && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
                Los datos cambiaron después de este análisis. Actualízalo para
                incorporar las métricas más recientes.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 dark:border-border/60">
              <p className="text-[11px] text-muted-foreground">
                Generado el {formatGeneratedAt(data.generatedAt)} ·{" "}
                {data.cached ? "reutilizado del caché" : "recién generado"}
              </p>
              <p className="text-[11px] text-muted-foreground/70 dark:text-muted-foreground">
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

function toMessage(error: unknown): string {
  return error instanceof Error && error.message !== ""
    ? error.message
    : "No pudimos generar el análisis. Inténtalo de nuevo.";
}
