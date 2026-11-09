"use client";

import dynamic from "next/dynamic";

/**
 * Entrada solo-cliente de la biblioteca: usa axios (`/api`, URL relativa
 * válida únicamente en el navegador) y `useSearchParams`. Se excluye del SSR
 * igual que las demás vistas de datos del dashboard.
 */
export const MediaLibraryLoader = dynamic(
  () =>
    import("@/features/library/components/MediaLibrary").then(
      (module) => module.MediaLibrary,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-col gap-5 pb-6">
        <div className="bg-card border border-border rounded-[22px] p-8 shadow-xs text-center">
          <p className="text-sm text-muted-foreground">
            Cargando biblioteca…
          </p>
        </div>
      </div>
    ),
  },
);
