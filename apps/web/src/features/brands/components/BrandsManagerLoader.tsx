"use client";

import dynamic from "next/dynamic";

/**
 * Entrada solo-cliente de `BrandsManager`: suspende con `use()` sobre
 * axios (`/api`, URL relativa válida solo en el navegador). Renderizarla
 * en el servidor revienta el SSR con "Invalid URL" y degrada toda la
 * página a client-rendering, así que se excluye del SSR.
 */
export const BrandsManagerLoader = dynamic(
  () =>
    import("@/features/brands/components/BrandsManager").then(
      (module) => module.BrandsManager,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="bg-card border border-border rounded-[22px] p-8 shadow-xs text-center">
        <p className="text-sm text-muted-foreground">
          Cargando marcas…
        </p>
      </div>
    ),
  },
);
