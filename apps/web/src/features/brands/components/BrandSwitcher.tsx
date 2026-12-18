"use client";

import { Suspense, use, useEffect, useRef, useState } from "react";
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
        <div className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-slate-600 text-xs sm:text-sm text-gray-400">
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
  const menuRef = useRef<HTMLDivElement>(null);

  // Cierra con clic afuera o Escape (mismo patrón que el menú de usuarios).
  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        menuRef.current !== null &&
        !menuRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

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
      <span className="text-xs sm:text-sm text-gray-400 px-3 py-1.5">
        Sin marcas
      </span>
    );
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-slate-600 bg-transparent hover:border-gray-400 dark:hover:border-slate-400 text-xs sm:text-sm font-medium text-gray-800 dark:text-gray-200 cursor-pointer transition-colors"
      >
        <span className="truncate max-w-27.5 sm:max-w-35">{selected.name}</span>
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className={`w-3.5 h-3.5 text-gray-400 shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label="Marcas disponibles"
          className="absolute right-0 z-50 mt-2 max-h-72 w-48 overflow-y-auto rounded-xl border border-gray-200 dark:border-[#2d374e] bg-white dark:bg-[#232a3e] py-1.5 shadow-lg"
        >
          <div className="px-3 py-1 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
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
                  ? "bg-gray-100/80 dark:bg-[#2d374e] text-[#083A3D] dark:text-white font-medium"
                  : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#28324a]"
              }`}
            >
              <span className="min-w-0 truncate">{brand.name}</span>
              {brand.id === selected.id && (
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
