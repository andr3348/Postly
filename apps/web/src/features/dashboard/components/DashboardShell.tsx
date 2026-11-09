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
      <div className="min-h-screen bg-background text-foreground flex p-3.5 gap-3.5 transition-colors duration-300 font-sans">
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

          {/* Contenido Inyectado con glow de fondo por tab */}
          <main className="relative flex-1 overflow-hidden">
            <div
              aria-hidden="true"
              className="dashboard-glow pointer-events-none absolute inset-0"
            />
            <div className="relative z-10">{children}</div>
          </main>
        </div>
      </div>
    </BrandProvider>
  );
}
