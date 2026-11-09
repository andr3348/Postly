"use client";

import dynamic from "next/dynamic";

/**
 * Entrada solo-cliente de `UsersManager`: usa axios (`/api`, URL relativa
 * válida solo en el navegador). Se excluye del SSR igual que las demás
 * vistas de datos del dashboard.
 */
export const UsersManagerLoader = dynamic(
  () =>
    import("@/features/users/components/UsersManager").then(
      (module) => module.UsersManager,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="bg-card border border-border rounded-[22px] p-8 shadow-xs text-center">
        <p className="text-sm text-muted-foreground">
          Cargando usuarios…
        </p>
      </div>
    ),
  },
);
