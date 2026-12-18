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
    <>
      <h1 className="text-lg sm:text-xl font-semibold text-[#083A3D] dark:text-white">
        Perfil de Usuario
      </h1>
      <section className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-6 sm:p-8 shadow-xs transition-colors duration-200">
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 rounded-full bg-[#083A3D] dark:bg-[#394560] text-white flex items-center justify-center text-xl font-semibold shrink-0 select-none">
            {initials(displayName)}
          </div>
          <div className="min-w-0">
            <p className="text-lg font-semibold text-gray-900 dark:text-white truncate">
              {displayName}
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
              {displayEmail}
            </p>
            <span className="inline-flex mt-2 items-center rounded-full bg-[#083A3D]/10 dark:bg-[#7387b3]/20 px-3 py-1 text-xs font-medium text-[#083A3D] dark:text-[#c7d2fe]">
              {displayRole}
            </span>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-gray-100 pt-5 dark:border-slate-800 sm:grid-cols-2">
          <div className="min-w-0 rounded-xl border border-gray-100 bg-gray-50/70 p-4 dark:border-slate-700/60 dark:bg-[#2c364d]/60">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-400">
              Nombre de cuenta
            </span>
            <span className="block truncate text-sm font-medium text-gray-800 dark:text-gray-200">
              {displayName}
            </span>
          </div>

          <div className="min-w-0 rounded-xl border border-gray-100 bg-gray-50/70 p-4 dark:border-slate-700/60 dark:bg-[#2c364d]/60">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-400">
              Rol del sistema
            </span>
            <span className="block truncate text-sm font-medium text-gray-800 dark:text-gray-200">
              {displayRole}
            </span>
          </div>
        </div>
      </section>
    </>
  );
}
