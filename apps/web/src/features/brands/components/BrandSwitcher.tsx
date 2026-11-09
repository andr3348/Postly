"use client";

import { Suspense, use, useEffect, useState } from "react";
import { getBrandsCached, useBrandsVersion } from "@/features/brands/api";
import { useBrand } from "@/features/brands/BrandContext";

/**
 * Selector de marca con datos reales (`GET /brands`).
 * La selección vive en `BrandContext` (localStorage); aquí se valida contra
 * la lista real y se auto-repara si el ID guardado ya no existe.
 */
export function BrandSwitcher() {
  // La key fuerza un remonte completo cuando se crea/edita una marca: así el
  // selector no se queda con la promesa/lista anterior.
  const version = useBrandsVersion();
  return (
    <Suspense
      fallback={
        <div className="px-3 py-1.5 rounded-xl border border-border text-xs sm:text-sm text-muted-foreground/70">
          Cargando…
        </div>
      }
    >
      <BrandSwitcherInner key={version} />
    </Suspense>
  );
}

function BrandSwitcherInner() {
  const { brands } = use(getBrandsCached());
  const { selectedId, select } = useBrand();
  const [isOpen, setIsOpen] = useState(false);

  // Auto-repara una selección huérfana (marca borrada/recreada o DB
  // reseteada): si el ID persistido no existe —o no hay selección— la
  // primera marca disponible pasa a ser la activa.
  useEffect(() => {
    const first = brands[0];
    if (first === undefined) return;
    if (selectedId !== null && brands.some((brand) => brand.id === selectedId)) {
      return;
    }
    select(first.id);
  }, [brands, selectedId, select]);

  const selected =
    brands.find((brand) => brand.id === selectedId) ?? brands[0] ?? null;

  if (selected === null) {
    return (
      <span className="text-xs sm:text-sm text-muted-foreground/70 px-3 py-1.5">
        Sin marcas
      </span>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-border bg-transparent hover:bg-muted/50 text-xs sm:text-sm font-medium text-foreground cursor-pointer transition-colors"
      >
        <span className="truncate max-w-27.5 sm:max-w-35">{selected.name}</span>
        <svg
          viewBox="0 0 24 24"
          className="w-3.5 h-3.5 text-muted-foreground/70 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <polyline points="7 15 12 20 17 15" />
          <polyline points="7 9 12 4 17 9" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-48 bg-card border border-border rounded-xl shadow-lg py-1.5 z-50">
          <div className="px-3 py-1 text-[11px] font-semibold text-muted-foreground/70 uppercase tracking-wider">
            Marcas disponibles
          </div>
          {brands.map((brand) => (
            <button
              key={brand.id}
              type="button"
              onClick={() => {
                select(brand.id);
                setIsOpen(false);
              }}
              className={`w-full text-left px-3.5 py-2 text-xs sm:text-sm transition-colors cursor-pointer flex items-center justify-between ${
                brand.id === selected.id
                  ? "bg-accent/10 text-foreground font-medium"
                  : "text-foreground/80 hover:bg-muted"
              }`}
            >
              <span>{brand.name}</span>
              {brand.id === selected.id && (
                <span className="w-1.5 h-1.5 rounded-full bg-accent" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
