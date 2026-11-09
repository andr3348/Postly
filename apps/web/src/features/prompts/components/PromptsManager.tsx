"use client";

import { Suspense, use, useState } from "react";
import Link from "next/link";
import { getBrandsCached } from "@/features/brands/api";
import { useBrand } from "@/features/brands/BrandContext";
import {
  createPromptTemplate,
  deletePromptTemplate,
  getPromptTemplatesCached,
  invalidatePromptTemplates,
  seedDefaultPromptTemplates,
  updatePromptTemplate,
  type PromptTemplate,
  type PromptTemplatePayload,
} from "@/features/prompts/api";
import { PromptForm } from "@/features/prompts/components/PromptForm";
import { Modal } from "@/shared/components/Modal";

export function PromptsManager() {
  return (
    <Suspense fallback={<Panel text="Cargando plantillas…" />}>
      <ManagerInner />
    </Suspense>
  );
}

function ManagerInner() {
  const { brands } = use(getBrandsCached());
  const { selectedId } = useBrand();
  const [version, setVersion] = useState(0);
  const brand =
    brands.find((entry) => entry.id === selectedId) ?? brands[0] ?? null;

  if (brand === null) {
    return (
      <Panel>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Sin marcas todavía.{" "}
          <Link
            href="/dashboard/brands"
            className="font-medium text-[#2d79f3] hover:underline"
          >
            Crea una marca
          </Link>{" "}
          para definir sus plantillas de prompt.
        </p>
      </Panel>
    );
  }

  return (
    <div className="flex flex-col gap-5 pb-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold text-[#083A3D] dark:text-white">
            Plantillas IA
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Prompts reutilizables por tipo de contenido · Marca: {brand.name}
          </p>
        </div>
      </div>

      <Suspense fallback={<Panel text="Cargando plantillas…" />}>
        <PromptsContent
          key={`${brand.id}-${version}`}
          brandId={brand.id}
          onChanged={() => {
            invalidatePromptTemplates(brand.id);
            setVersion((value) => value + 1);
          }}
        />
      </Suspense>
    </div>
  );
}

function PromptsContent({
  brandId,
  onChanged,
}: {
  brandId: string;
  onChanged: () => void;
}) {
  const templates = use(getPromptTemplatesCached(brandId));
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<PromptTemplate | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleCreate = async (data: PromptTemplatePayload): Promise<void> => {
    await createPromptTemplate({ brandId, ...data });
    setShowCreate(false);
    onChanged();
  };

  const handleUpdate = async (
    id: string,
    data: PromptTemplatePayload,
  ): Promise<void> => {
    await updatePromptTemplate(id, data);
    setEditing(null);
    onChanged();
  };

  const handleToggle = async (template: PromptTemplate): Promise<void> => {
    setErrorMsg("");
    try {
      await updatePromptTemplate(template.id, {
        ...toPayload(template),
        isActive: !template.isActive,
      });
      onChanged();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo actualizar");
    }
  };

  const handleDelete = async (id: string): Promise<void> => {
    setErrorMsg("");
    try {
      await deletePromptTemplate(id);
      setConfirmingId(null);
      onChanged();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo eliminar");
    }
  };

  const handleSeed = async (): Promise<void> => {
    setSeeding(true);
    setErrorMsg("");
    try {
      await seedDefaultPromptTemplates(brandId);
      onChanged();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "No se pudieron crear las plantillas",
      );
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {templates.length} plantilla{templates.length === 1 ? "" : "s"} en esta
          marca
        </p>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="bg-[#151717] text-white text-sm font-medium rounded-[10px] px-5 h-[42px] cursor-pointer hover:bg-[#252727] dark:bg-white dark:text-[#151717] dark:hover:bg-gray-200 transition-colors duration-200"
        >
          Nueva plantilla
        </button>
      </div>

      {errorMsg !== "" && (
        <p className="text-sm text-red-500 font-medium">{errorMsg}</p>
      )}

      <Modal
        title="Nueva plantilla"
        open={showCreate}
        onClose={() => setShowCreate(false)}
      >
        <PromptForm
          submitLabel="Crear plantilla"
          onSubmit={handleCreate}
          onCancel={() => setShowCreate(false)}
        />
      </Modal>

      <Modal
        title="Editar plantilla"
        open={editing !== null}
        onClose={() => setEditing(null)}
      >
        {editing !== null && (
          <PromptForm
            initial={toFormInitial(editing)}
            submitLabel="Guardar cambios"
            onSubmit={(data) => handleUpdate(editing.id, data)}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      {templates.length === 0 ? (
        <EmptyState onSeed={() => void handleSeed()} seeding={seeding} />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {templates.map((template) => (
            <article
              key={template.id}
              className="flex flex-col gap-3 rounded-[22px] border border-gray-100 bg-white p-5 shadow-xs dark:border-[#2d374e] dark:bg-[#232a3e]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#e5f4ef] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#0f766e] dark:bg-[#123a3a] dark:text-[#7dd3c7]">
                      {template.category}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        template.isActive
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                          : "bg-gray-100 text-gray-500 dark:bg-slate-800 dark:text-gray-400"
                      }`}
                    >
                      {template.isActive ? "Activa" : "Inactiva"}
                    </span>
                  </div>
                  <h2 className="mt-2 truncate text-sm font-semibold text-[#083A3D] dark:text-white">
                    {template.name}
                  </h2>
                  {template.description !== null &&
                    template.description.trim() !== "" && (
                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        {template.description}
                      </p>
                    )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <PromptPreview label="Texto" value={template.textPrompt} />
                <PromptPreview label="Media" value={template.mediaPrompt} />
              </div>

              <div className="flex flex-wrap gap-1.5">
                <DefaultChip
                  label="Plataforma"
                  value={template.defaultPlatform}
                />
                <DefaultChip label="Formato" value={template.defaultFormat} />
                <DefaultChip label="Media" value={template.defaultMediaType} />
              </div>

              <div className="mt-auto flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditing(template)}
                  className="text-xs font-medium rounded-[10px] px-4 h-[36px] cursor-pointer text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#2d374e] transition-colors"
                >
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggle(template)}
                  className="text-xs font-medium rounded-[10px] px-4 h-[36px] cursor-pointer text-[#0f766e] hover:bg-[#eef8f5] dark:text-[#7dd3c7] dark:hover:bg-[#2d374e] transition-colors"
                >
                  {template.isActive ? "Desactivar" : "Activar"}
                </button>
                {confirmingId === template.id ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleDelete(template.id)}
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
                    onClick={() => setConfirmingId(template.id)}
                    className="text-xs font-medium rounded-[10px] px-4 h-[36px] cursor-pointer text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                  >
                    Eliminar
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function PromptPreview({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[12px] bg-gray-50 px-3 py-2 dark:bg-slate-800/60">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
        {label}
      </p>
      <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-gray-600 dark:text-gray-300">
        {value}
      </p>
    </div>
  );
}

function DefaultChip({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  if (value === null) return null;
  return (
    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600 dark:bg-slate-800 dark:text-gray-300">
      {label}: {value}
    </span>
  );
}

function EmptyState({
  onSeed,
  seeding,
}: {
  onSeed: () => void;
  seeding: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[22px] border border-gray-100 bg-white px-6 py-12 text-center shadow-xs dark:border-[#2d374e] dark:bg-[#232a3e]">
      <h2 className="text-base font-semibold text-[#083A3D] dark:text-white">
        Aún no hay plantillas
      </h2>
      <p className="max-w-xl text-sm text-gray-500 dark:text-gray-400">
        Crea una plantilla para reutilizar instrucciones de texto y media, o
        carga las sugeridas para empezar más rápido.
      </p>
      <button
        type="button"
        onClick={onSeed}
        disabled={seeding}
        className="bg-[#151717] text-white text-sm font-medium rounded-[10px] px-5 h-[42px] cursor-pointer hover:bg-[#252727] transition-colors disabled:opacity-50"
      >
        {seeding ? "Cargando…" : "Cargar plantillas sugeridas"}
      </button>
    </div>
  );
}

function toPayload(template: PromptTemplate): PromptTemplatePayload {
  return {
    name: template.name,
    category: template.category,
    description: template.description,
    textPrompt: template.textPrompt,
    mediaPrompt: template.mediaPrompt,
    defaultPlatform: template.defaultPlatform,
    defaultFormat: template.defaultFormat,
    defaultMediaType: template.defaultMediaType,
    isActive: template.isActive,
    sortOrder: template.sortOrder,
  };
}

function toFormInitial(template: PromptTemplate) {
  return {
    name: template.name,
    category: template.category,
    description: template.description ?? "",
    textPrompt: template.textPrompt,
    mediaPrompt: template.mediaPrompt,
    defaultPlatform: template.defaultPlatform,
    defaultFormat: template.defaultFormat,
    defaultMediaType: template.defaultMediaType,
    isActive: template.isActive,
    sortOrder: template.sortOrder,
  };
}

function Panel({
  children,
  text,
}: {
  children?: React.ReactNode;
  text?: string;
}) {
  return (
    <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-8 shadow-xs text-center">
      {children ?? (
        <p className="text-sm text-gray-500 dark:text-gray-400">{text}</p>
      )}
    </div>
  );
}
