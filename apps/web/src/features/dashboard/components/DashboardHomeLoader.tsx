"use client";

import dynamic from "next/dynamic";

/**
 * Entrada solo-cliente de `DashboardHome`: suspende con `use()` sobre
 * axios (`/api`, URL relativa válida solo en el navegador). Renderizarla
 * en el servidor revienta el SSR con "Invalid URL" y degrada toda la
 * página a client-rendering, así que se excluye del SSR.
 */
export const DashboardHomeLoader = dynamic(
  () =>
    import("@/features/dashboard/components/DashboardHome").then(
      (module) => module.DashboardHome,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-col gap-5 pb-6">
        <div className="bg-card border border-border rounded-[22px] p-8 shadow-xs text-center">
          <p className="text-sm text-muted-foreground">
            Cargando métricas…
          </p>
        </div>
      </div>
    ),
  },
);
