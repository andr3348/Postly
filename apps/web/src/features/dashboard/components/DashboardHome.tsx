"use client";

import { Suspense, use } from "react";
import Link from "next/link";
import { getBrandsCached, useBrandsVersion } from "@/features/brands/api";
import { useBrand } from "@/features/brands/BrandContext";
import { getAnalyticsSummary } from "@/features/dashboard/api";
import type { AnalyticsSummary } from "@/features/dashboard/schemas";
import {
  FacebookIcon,
  InstagramIcon,
  LinkedinIcon,
  TiktokIcon,
} from "@/shared/components/icons/DashboardIcons";

/**
 * Plataformas del backend (sin excepciones: nada fuera del enum existe).
 * LinkedIn/TikTok están en el enum pero hoy no publican: se muestran como
 * próximas y no cuentan en los totales de canales disponibles (solo Meta).
 */
const PLATFORMS = [
  { key: "FACEBOOK", name: "Facebook", Icon: FacebookIcon },
  { key: "INSTAGRAM", name: "Instagram", Icon: InstagramIcon },
  { key: "LINKEDIN", name: "LinkedIn", Icon: LinkedinIcon, comingSoon: true },
  { key: "TIKTOK", name: "TikTok", Icon: TiktokIcon, comingSoon: true },
] as const;

const AVAILABLE_PLATFORMS = PLATFORMS.filter((platform) => !("comingSoon" in platform));

const compact = new Intl.NumberFormat("es", { notation: "compact" });

/** Promesas cacheadas por marca: `use()` las suspende hasta resolver. */
const summaryCache = new Map<string, Promise<AnalyticsSummary>>();

function getSummary(brandId: string): Promise<AnalyticsSummary> {
  let promise = summaryCache.get(brandId);
  if (promise === undefined) {
    promise = getAnalyticsSummary({ brandId });
    summaryCache.set(brandId, promise);
  }
  return promise;
}

/** Invalida el caché para reintentar tras un error (ver `error.tsx`). */
export function invalidateSummary(): void {
  summaryCache.clear();
}

export function DashboardHome() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-5 pb-6">
          <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-8 shadow-xs text-center">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Cargando métricas…
            </p>
          </div>
        </div>
      }
    >
      <HomeContent />
    </Suspense>
  );
}

function HomeContent() {
  // Se re-suspende al crear/editar marcas y al cambiar el selector.
  useBrandsVersion();
  const { brands } = use(getBrandsCached());
  const { selectedId } = useBrand();
  const current =
    brands.find((brand) => brand.id === selectedId) ?? brands[0] ?? null;

  if (current === null) {
    return (
      <div className="flex flex-col gap-5 pb-6">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold text-[#083A3D] dark:text-white">
            Resumen general
          </h1>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 sm:text-sm">
            Métricas de la marca seleccionada
          </p>
        </div>
        <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-8 shadow-xs text-center">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Sin marcas todavía.{" "}
            <Link
              href="/dashboard/brands"
              className="font-medium text-[#2d79f3] hover:underline"
            >
              Crea una marca
            </Link>{" "}
            para ver sus métricas.
          </p>
        </div>
      </div>
    );
  }

  return <HomeSummary key={current.id} brandId={current.id} />;
}

function HomeSummary({ brandId }: { brandId: string }) {
  const summary = use(getSummary(brandId));

  const availableKeys: ReadonlySet<string> = new Set(
    AVAILABLE_PLATFORMS.map((platform) => platform.key),
  );
  const connected = summary.byPlatform.filter((entry) =>
    availableKeys.has(entry.platform),
  ).length;
  const pending = AVAILABLE_PLATFORMS.length - connected;

  const metrics = [
    {
      title: "Publicaciones totales",
      value: String(summary.totalPublications),
      change: `${summary.byStatus["PUBLISHED"] ?? 0} publicadas`,
      isPositive: true,
    },
    {
      title: "Alcance total acumulado",
      value: compact.format(summary.totalImpressions),
      change: "últimos snapshots por canal",
      isPositive: true,
    },
    {
      title: "Engagement promedio",
      value: `${summary.engagementRate}%`,
      change: "interacciones / impresiones",
      isPositive: true,
    },
    {
      title: "Canales con métricas",
      value: `${connected} de ${AVAILABLE_PLATFORMS.length}`,
      change: pending > 0 ? `${pending} sin métricas` : "todos con métricas",
      isPositive: pending === 0,
    },
  ];

  const channels = PLATFORMS.map((platform) => {
    const { key, name, Icon } = platform;
    const comingSoon = "comingSoon" in platform;
    const synced = summary.byPlatform.some((entry) => entry.platform === key);
    return {
      name,
      Icon,
      comingSoon,
      connected: synced,
      status: comingSoon ? "Próximamente" : synced ? "Con métricas" : "Sin métricas",
    };
  });

  return (
    <div className="flex flex-col gap-5 pb-6">
      <div>
        <h1 className="text-lg sm:text-xl font-semibold text-[#083A3D] dark:text-white">
          Resumen general
        </h1>
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 sm:text-sm">
          Métricas de la marca seleccionada
        </p>
      </div>

      {/* Tarjetas de Métricas Principales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {metrics.map((metric) => (
          <div
            key={metric.title}
            className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-5 shadow-xs transition-all duration-200 hover:shadow-md"
          >
            <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              {metric.title}
            </span>
            <div className="text-2xl sm:text-3xl font-bold text-[#083A3D] dark:text-white mt-2 mb-1">
              {metric.value}
            </div>
            <span
              className={`text-xs font-medium ${
                metric.isPositive
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-amber-600 dark:text-amber-400"
              }`}
            >
              {metric.change}
            </span>
          </div>
        ))}
      </div>

      {/* Fila Principal: Panel de Resumen Omnicanal y Próximas Publicaciones */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
        {/* Canales Conectados */}
        <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#083A3D] dark:text-white mb-1">
              Estado de Canales
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-5">
              Plataformas con métricas registradas
            </p>

            <div className="flex flex-col gap-3">
              {channels.map((channel) => {
                const Icon = channel.Icon;
                return (
                  <div
                    key={channel.name}
                    className="flex items-center justify-between p-3 rounded-xl bg-gray-50/70 dark:bg-[#2c364d]/60 border border-gray-100 dark:border-slate-700/60"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="w-5 h-5 flex items-center justify-center shrink-0">
                        <Icon
                          className={`w-5 h-5${channel.comingSoon ? " opacity-50 grayscale" : ""}`}
                        />
                      </div>
                      <span
                        className={`truncate text-xs sm:text-sm font-medium ${channel.comingSoon ? "text-gray-400 dark:text-gray-500" : "text-gray-800 dark:text-gray-200"}`}
                      >
                        {channel.name}
                      </span>
                    </div>

                    <span
                      className={`shrink-0 whitespace-nowrap text-xs font-semibold px-2.5 py-1 rounded-full ${
                        channel.comingSoon
                          ? "border border-dashed border-gray-300 text-gray-500 dark:border-slate-600 dark:text-gray-400"
                          : channel.connected
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                            : "bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-gray-400"
                      }`}
                    >
                      {channel.status}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Insights reales: viven en Informes (POST /analytics/insights).
            La home no fabrica cifras: solo enlaza a ese análisis. */}
        <div className="lg:col-span-2 bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-base font-semibold text-[#083A3D] dark:text-white">
                Insights Estratégicos con IA
              </h2>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-5">
              El análisis estratégico de tus métricas se genera en Informes,
              con datos reales de la marca y aviso cuando están desactualizados.
            </p>

            <div className="p-4 rounded-2xl bg-gray-50/90 dark:bg-[#2c364d]/60 border border-gray-100 dark:border-slate-700/60">
              <span className="text-xs font-semibold text-[#083A3D] dark:text-emerald-400 block mb-1">
                💡 Sin datos inventados
              </span>
              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                Aquí solo verás los totales reales de arriba. Para ver
                recomendaciones, tendencias y formatos destacados generados
                por IA,{" "}
                <Link
                  href="/dashboard/analytics"
                  className="font-medium text-[#2d79f3] hover:underline"
                >
                  abre Informes
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
