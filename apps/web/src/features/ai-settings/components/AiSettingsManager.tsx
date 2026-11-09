"use client";

import Link from "next/link";
import { Suspense, use, useEffect, useState } from "react";
import {
  getBrandAiSettings,
  type BrandAiSettings,
} from "@/features/ai-settings/api";
import { AiSettingsForm } from "@/features/ai-settings/components/AiSettingsForm";
import { useSessionUser } from "@/features/auth/session";
import { getBrandsCached, useBrandsVersion } from "@/features/brands/api";
import { useBrand } from "@/features/brands/BrandContext";

export function AiSettingsManager() {
  const user = useSessionUser();

  if (user === null) {
    return <LoadingCard message="Verificando permisos…" />;
  }
  if (user.role !== "ADMIN") {
    return <AccessDenied />;
  }

  return (
    <Suspense fallback={<LoadingCard message="Cargando configuración de IA…" />}>
      <ManagerContent />
    </Suspense>
  );
}

function ManagerContent() {
  useBrandsVersion();
  const { brands } = use(getBrandsCached());
  const { selectedId } = useBrand();

  const current =
    brands.find((brand) => brand.id === selectedId) ?? brands[0] ?? null;

  if (current === null) {
    return (
      <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-8 shadow-xs text-center">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Sin marcas todavía. Crea una marca antes de configurar la IA.
        </p>
      </div>
    );
  }

  return (
    <SettingsPanel
      key={current.id}
      brandId={current.id}
      brandName={current.name}
    />
  );
}

function SettingsPanel({
  brandId,
  brandName,
}: {
  readonly brandId: string;
  readonly brandName: string;
}) {
  const [settings, setSettings] = useState<BrandAiSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    getBrandAiSettings(brandId)
      .then((result) => {
        if (!active) return;
        setSettings(result.settings);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "No se pudo cargar la configuración",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [brandId, reloadKey]);

  if (loading) {
    return <LoadingCard message="Cargando configuración de IA…" />;
  }

  if (errorMsg !== "" || settings === null) {
    return (
      <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-8 shadow-xs text-center flex flex-col items-center gap-3">
        <p className="text-sm text-red-500 font-medium">
          {errorMsg || "No se pudo cargar la configuración."}
        </p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            setErrorMsg("");
            setReloadKey((current) => current + 1);
          }}
          className="text-sm font-medium rounded-[10px] px-4 h-[38px] cursor-pointer text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#2d374e] transition-colors border border-gray-200 dark:border-[#2d374e]"
        >
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <AiSettingsForm
      brandId={brandId}
      brandName={brandName}
      settings={settings}
      onSaved={setSettings}
    />
  );
}

function LoadingCard({ message }: { readonly message: string }) {
  return (
    <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-8 shadow-xs text-center">
      <p className="text-sm text-gray-500 dark:text-gray-400">{message}</p>
    </div>
  );
}

function AccessDenied() {
  return (
    <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-8 shadow-xs text-center flex flex-col items-center gap-3">
      <h1 className="text-lg font-semibold text-[#083A3D] dark:text-white">
        Solo administradores
      </h1>
      <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md">
        La configuración de proveedores de IA está reservada al rol
        Administrador. El backend también rechaza las mutaciones de cualquier
        otra cuenta.
      </p>
      <Link
        href="/dashboard"
        className="text-sm font-medium rounded-[10px] px-4 h-[38px] inline-flex items-center text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#2d374e] transition-colors border border-gray-200 dark:border-[#2d374e]"
      >
        Volver al dashboard
      </Link>
    </div>
  );
}
