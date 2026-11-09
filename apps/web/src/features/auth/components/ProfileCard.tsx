"use client";

import { ROLE_LABEL } from "@/features/auth/role-label";
import { useSessionUser } from "@/features/auth/session";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part.charAt(0).toUpperCase()).join("") || "U";
}

/**
 * Vista de perfil (solo lectura según los contratos de login/me).
 * Muestra el nombre y el rol autenticados por el backend.
 */
export function ProfileCard() {
  const user = useSessionUser();

  const displayName = user?.name ?? "Usuario Alma Quinta";
  const displayEmail = user?.email ?? "marketing@almaquinta.com";
  const displayRole = user ? ROLE_LABEL[user.role] : "Marketing";

  return (
    <div className="flex flex-col gap-5 pb-6">
      <div className="bg-card border border-border rounded-[22px] p-6 sm:p-8 shadow-xs transition-colors duration-200">
        <h1 className="text-lg sm:text-xl font-semibold text-foreground mb-6">
          Perfil de Usuario
        </h1>

        <div className="flex items-center gap-5">
          <div className="w-16 h-16 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xl font-semibold shrink-0 select-none">
            {initials(displayName)}
          </div>
          <div className="min-w-0">
            <p className="text-lg font-semibold text-foreground truncate">
              {displayName}
            </p>
            <p className="text-sm text-muted-foreground truncate">
              {displayEmail}
            </p>
            <span className="inline-flex mt-2 items-center rounded-full bg-accent/15 px-3 py-1 text-xs font-medium text-foreground">
              {displayRole}
            </span>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-border grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-muted/60 border border-border dark:border-border/60">
            <span className="text-xs font-semibold text-muted-foreground/70 uppercase tracking-wider block mb-1">
              Nombre de cuenta
            </span>
            <span className="text-sm font-medium text-foreground">
              {displayName}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-muted/60 border border-border dark:border-border/60">
            <span className="text-xs font-semibold text-muted-foreground/70 uppercase tracking-wider block mb-1">
              Rol del sistema
            </span>
            <span className="text-sm font-medium text-foreground">
              {displayRole}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
