"use client";

import { useState, type ReactNode } from "react";
import { DashboardSidebar } from "./DashboardSidebar";
import { DashboardNavbar } from "./DashboardNavbar";
import { BrandProvider } from "@/features/brands/BrandContext";

interface DashboardShellProps {
  children: ReactNode;
}

export function DashboardShell({ children }: DashboardShellProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <BrandProvider>
      {/* Contenedor global del dashboard: el glow vive aquí, detrás del
          sidebar, la navbar y el contenido, para no marcar el borde del
          contenedor de cada vista. */}
      <div className="relative min-h-screen bg-background text-foreground transition-colors duration-300 font-sans">
        <div
          aria-hidden="true"
          className="dashboard-glow pointer-events-none absolute inset-0"
        />

        <div className="relative z-10 flex min-h-screen p-3.5 gap-3.5">
          {/* Sidebar Lateral */}
          <DashboardSidebar
            isCollapsed={isCollapsed}
            onToggleCollapse={() => setIsCollapsed(!isCollapsed)}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
          />

          {/* Área Principal de Contenido */}
          <div className="flex-1 flex flex-col min-w-0 gap-3.5">
            {/* Barra Superior */}
            <DashboardNavbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />

            {/* Contenido Inyectado */}
            <main className="flex-1">{children}</main>
          </div>
        </div>
      </div>
    </BrandProvider>
  );
}
