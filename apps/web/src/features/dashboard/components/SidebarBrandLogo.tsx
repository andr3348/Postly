"use client";

import { useEffect, useState } from "react";
import { getBrandsCached, useBrandsVersion } from "@/features/brands/api";
import type { Brand } from "@/features/brands/api";
import { useBrand } from "@/features/brands/BrandContext";
import { BrandLogo } from "@/features/brands/components/BrandLogo";

interface SidebarBrandLogoProps {
  readonly collapsed: boolean;
}

/**
 * Logo de la marca activa en el sidebar. Vive en un componente cargado solo en
 * cliente (dynamic ssr:false) porque `getBrandsCached()` usa axios con una URL
 * relativa que no existe durante el render del servidor.
 *
 * La carga es por efecto (no `use()`), para que el logo se refresque de forma
 * fiable cuando `invalidateBrands()` incrementa la versión tras editar la marca.
 */
export function SidebarBrandLogo({ collapsed }: SidebarBrandLogoProps) {
  const dimensions = collapsed ? "w-9 h-9" : "w-11 h-11";
  const version = useBrandsVersion();
  const [brands, setBrands] = useState<readonly Brand[] | null>(null);
  const { selectedId } = useBrand();

  useEffect(() => {
    let cancelled = false;
    getBrandsCached()
      .then((result) => {
        if (!cancelled) setBrands(result.brands);
      })
      .catch(() => {
        if (!cancelled) setBrands([]);
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  if (brands === null) {
    return (
      <span
        aria-hidden="true"
        className={`${dimensions} rounded-xl bg-gray-100 dark:bg-slate-800 animate-pulse`}
      />
    );
  }

  const brand =
    brands.find((candidate) => candidate.id === selectedId) ??
    brands[0] ??
    null;

  if (brand === null) {
    return <BrandLogo name="Postly" logoUrl={null} className={dimensions} />;
  }

  return (
    <BrandLogo
      key={brand.logoUrl ?? "no-logo"}
      name={brand.name}
      logoUrl={brand.logoUrl}
      className={dimensions}
    />
  );
}
