"use client";

import { Suspense, use } from "react";
import { getBrandsCached, useBrandsVersion } from "@/features/brands/api";
import { useBrand } from "@/features/brands/BrandContext";
import { BrandLogo } from "@/features/brands/components/BrandLogo";

interface SidebarBrandLogoProps {
  readonly collapsed: boolean;
}

/**
 * Logo de la marca activa en el sidebar. Vive en un componente cargado solo en
 * cliente (dynamic ssr:false) porque `getBrandsCached()` usa axios con una URL
 * relativa que no existe durante el render del servidor.
 */
export function SidebarBrandLogo({ collapsed }: SidebarBrandLogoProps) {
  const dimensions = collapsed ? "w-9 h-9" : "w-11 h-11";
  return (
    <Suspense
      fallback={
        <span
          aria-hidden="true"
          className={`${dimensions} rounded-xl bg-gray-100 dark:bg-slate-800 animate-pulse`}
        />
      }
    >
      <SidebarBrandLogoInner dimensions={dimensions} />
    </Suspense>
  );
}

function SidebarBrandLogoInner({ dimensions }: { dimensions: string }) {
  useBrandsVersion();
  const { brands } = use(getBrandsCached());
  const { selectedId } = useBrand();
  const brand =
    brands.find((candidate) => candidate.id === selectedId) ??
    brands[0] ??
    null;

  if (brand === null) {
    return <BrandLogo name="Postly" logoUrl={null} className={dimensions} />;
  }

  return (
    <BrandLogo
      name={brand.name}
      logoUrl={brand.logoUrl}
      className={dimensions}
    />
  );
}
