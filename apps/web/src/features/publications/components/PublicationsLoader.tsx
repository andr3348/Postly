"use client";

import dynamic from "next/dynamic";

/**
 * Entradas solo-cliente de las vistas de publications: suspenden con `use()`
 * sobre axios (`/api`, URL relativa válida solo en el navegador). Se excluyen
 * del SSR igual que `BrandsManagerLoader`.
 */
export const PublicationsLoader = dynamic(
  () =>
    import("@/features/publications/components/PublicationsTray").then(
      (module) => module.PublicationsTray,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="bg-card border border-border rounded-[22px] p-8 shadow-xs text-center">
        <p className="text-sm text-muted-foreground">Cargando publicaciones…</p>
      </div>
    ),
  },
);

export const PublicationDetailLoader = dynamic(
  () =>
    import("@/features/publications/components/PublicationDetail").then(
      (module) => module.PublicationDetail,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="bg-card border border-border rounded-[22px] p-8 shadow-xs text-center">
        <p className="text-sm text-muted-foreground">Cargando publicación…</p>
      </div>
    ),
  },
);

export const PublicationEditorLoader = dynamic(
  () =>
    import("@/features/publications/components/PublicationEditor").then(
      (module) => module.PublicationEditor,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="bg-card border border-border rounded-[22px] p-8 shadow-xs text-center">
        <p className="text-sm text-muted-foreground">Cargando borrador…</p>
      </div>
    ),
  },
);
