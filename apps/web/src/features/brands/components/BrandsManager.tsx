"use client";

import Link from "next/link";
import { Suspense, use, useCallback, useState } from "react";
import {
  createBrand,
  deleteBrand,
  getBrandsCached,
  invalidateBrands,
  updateBrand,
  useBrandsVersion,
} from "@/features/brands/api";
import type { BrandFormInput } from "@/features/brands/schemas";
import { useSessionUser } from "@/features/auth/session";
import { useBrand } from "@/features/brands/BrandContext";
import { BrandForm } from "@/features/brands/components/BrandForm";
import { BrandLogo } from "@/features/brands/components/BrandLogo";
import { Modal } from "@/shared/components/Modal";

export function BrandsManager() {
  const version = useBrandsVersion();
  const refresh = useCallback(() => invalidateBrands(), []);

  return (
    <Suspense
      fallback={
        <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-8 shadow-xs text-center">
          <p className="text-sm text-gray-500 dark:text-gray-400">Cargando marcas…</p>
        </div>
      }
    >
      <ManagerInner key={version} onChanged={refresh} />
    </Suspense>
  );
}

function ManagerInner({ onChanged }: { onChanged: () => void }) {
  const { brands } = use(getBrandsCached());
  const { selectedId, select } = useBrand();
  const sessionUser = useSessionUser();
  const isAdmin = sessionUser?.role === "ADMIN";
  const isGlobalAdmin = isAdmin && sessionUser?.brandId == null;
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const currentId = selectedId ?? brands[0]?.id ?? null;

  /** Estable para no re-suscribir el efecto del modal en cada render. */
  const closeCreate = useCallback(() => setShowCreate(false), []);
  const closeEdit = useCallback(() => setEditingId(null), []);

  const editingBrand =
    editingId === null
      ? null
      : (brands.find((brand) => brand.id === editingId) ?? null);

  const handleCreate = async (data: BrandFormInput) => {
    const created = await createBrand(data);
    setShowCreate(false);
    // Selecciona la marca recién creada para que la vista actual y el
    // selector de arriba cambien juntos.
    select(created.brand.id);
    onChanged();
  };

  const handleUpdate = async (id: string, data: BrandFormInput) => {
    await updateBrand(id, data);
    setEditingId(null);
    onChanged();
  };

  const handleDelete = async (id: string) => {
    setErrorMsg("");
    try {
      await deleteBrand(id);
      setConfirmingId(null);
      onChanged();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo eliminar");
    }
  };

  return (
    <div className="flex flex-col gap-5 pb-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold text-[#083A3D] dark:text-white">
            Marcas
          </h1>
          {!isAdmin && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Solo un administrador puede crear, editar o eliminar marcas.
            </p>
          )}
        </div>
        {isGlobalAdmin && !showCreate && (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="bg-[#151717] text-white text-sm font-medium rounded-[10px] px-5 h-[42px] cursor-pointer hover:bg-[#252727] dark:bg-white dark:text-[#151717] dark:hover:bg-gray-200 transition-colors duration-200"
          >
            Nueva marca
          </button>
        )}
      </div>

      {errorMsg !== "" && (
        <p className="text-sm text-red-500 font-medium">{errorMsg}</p>
      )}

      <Modal title="Nueva marca" open={showCreate} onClose={closeCreate}>
        <BrandForm
          submitLabel="Crear marca"
          onSubmit={handleCreate}
          onCancel={closeCreate}
        />
      </Modal>

      <Modal title="Editar marca" open={editingBrand !== null} onClose={closeEdit}>
        {editingBrand !== null && (
          <BrandForm
            brandId={editingBrand.id}
            initial={{
              name: editingBrand.name,
              logoUrl: editingBrand.logoUrl,
              websiteUrl: editingBrand.websiteUrl,
              aiTone: editingBrand.aiTone,
              aiBrandVoice: editingBrand.aiBrandVoice,
              aiTargetAudience: editingBrand.aiTargetAudience,
              defaultHashtags: editingBrand.defaultHashtags,
              brandColors: editingBrand.brandColors,
              visualStyle: editingBrand.visualStyle,
            }}
            submitLabel="Guardar cambios"
            onSubmit={(data) => handleUpdate(editingBrand.id, data)}
            onCancel={closeEdit}
          />
        )}
      </Modal>

      {brands.length === 0 && !showCreate ? (
        <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-8 shadow-xs text-center">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Sin marcas todavía. Crea la primera para empezar a publicar.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {brands.map((brand) => (
            <article
              key={brand.id}
              className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-6 shadow-xs flex flex-col gap-3"
            >
                <div className="flex items-center gap-3">
                  <BrandLogo
                    key={brand.logoUrl ?? "no-logo"}
                    name={brand.name}
                    logoUrl={brand.logoUrl}
                  />
                  <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                    <h2
                      title={brand.name}
                      className="text-base font-semibold text-[#083A3D] dark:text-white truncate"
                    >
                      {brand.name}
                    </h2>
                    {brand.id === currentId && (
                      <span className="text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 px-2.5 py-1 rounded-full shrink-0">
                        Actual
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {brand.aiTone}
                </p>
                {brand.defaultHashtags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {brand.defaultHashtags.map((tag) => (
                      <span
                        key={tag}
                        className="text-[11px] font-medium bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300 px-2 py-0.5 rounded-full"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                {isAdmin && (
                  <div className="flex gap-2 mt-1">
                    <Link
                      href={`/dashboard/users?brandId=${brand.id}`}
                      className="inline-flex items-center text-xs font-medium rounded-[10px] px-4 h-[36px] cursor-pointer text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#2d374e] transition-colors"
                    >
                      Ver usuarios
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(brand.id);
                        setConfirmingId(null);
                      }}
                      className="text-xs font-medium rounded-[10px] px-4 h-[36px] cursor-pointer text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#2d374e] transition-colors"
                    >
                      Editar
                    </button>
                    {confirmingId === brand.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleDelete(brand.id)}
                          className="text-xs font-medium rounded-[10px] px-4 h-[36px] cursor-pointer bg-red-600 text-white hover:bg-red-700 transition-colors"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingId(null)}
                          className="text-xs font-medium rounded-[10px] px-4 h-[36px] cursor-pointer text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#2d374e] transition-colors"
                        >
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmingId(brand.id);
                          setEditingId(null);
                        }}
                        className="text-xs font-medium rounded-[10px] px-4 h-[36px] cursor-pointer text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                      >
                        Eliminar
                      </button>
                    )}
                  </div>
                )}
              </article>
          ))}
        </div>
      )}
    </div>
  );
}
