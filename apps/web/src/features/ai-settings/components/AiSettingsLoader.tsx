"use client";

import dynamic from "next/dynamic";

/**
 * Entrada solo-cliente de `AiSettingsManager`: usa axios (`/api`, URL relativa
 * válida solo en el navegador). Se excluye del SSR igual que las demás vistas
 * de datos del dashboard.
 */
export const AiSettingsLoader = dynamic(
  () =>
    import("@/features/ai-settings/components/AiSettingsManager").then(
      (module) => module.AiSettingsManager,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-8 shadow-xs text-center">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Cargando configuración de IA…
        </p>
      </div>
    ),
  },
);
