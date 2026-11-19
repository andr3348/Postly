"use client";

import { Suspense, use, useSyncExternalStore } from "react";
import { useBrand } from "@/features/brands/BrandContext";
import { getPromptTemplatesCached } from "@/features/prompts/api";
import { IdeasChat } from "@/features/ideas/components/IdeasChat";

export default function IdeasPage() {
  const { selectedId } = useBrand();
  // Igual que en `/new`: `selectedId` sale de localStorage, así que se
  // rendera esqueleto hasta hidratar para no romper el SSR.
  const mounted = useSyncExternalStore(
    subscribeToMount,
    getMountedSnapshot,
    getServerSnapshot,
  );

  return (
    <div className="flex flex-col gap-5 pb-6">
      <div>
        <h1 className="text-lg sm:text-xl font-semibold text-[#083A3D] dark:text-white">
          Ideas
        </h1>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
          Conversa con la IA usando tus plantillas; al elegir una idea se
          autocompleta en Nueva publicación.
        </p>
      </div>

      {!mounted ? (
        <IdeasSkeleton />
      ) : selectedId === null ? (
        <div className="rounded-[22px] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          Selecciona una marca en el switcher para empezar.
        </div>
      ) : (
        <Suspense fallback={<IdeasSkeleton />}>
          <IdeasTemplatesLoader brandId={selectedId} />
        </Suspense>
      )}
    </div>
  );
}

function IdeasTemplatesLoader({ brandId }: { brandId: string }) {
  const templates = use(getPromptTemplatesCached(brandId));
  return <IdeasChat key={brandId} brandId={brandId} templates={templates} />;
}

function IdeasSkeleton() {
  return (
    <div className="h-80 animate-pulse rounded-[22px] bg-gray-100 dark:bg-slate-800" />
  );
}

/** Montaje SSR-safe: en servidor `false`, en cliente `true` tras hidratar. */
function subscribeToMount(): () => void {
  return () => {};
}

function getMountedSnapshot(): boolean {
  return true;
}

function getServerSnapshot(): boolean {
  return false;
}
