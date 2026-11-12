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
        <p className="text-sm text-muted-foreground">
          Sin marcas todavía.{" "}
          <Link
            href="/dashboard/brands"
            className="font-medium text-foreground underline decoration-accent decoration-2 underline-offset-4 hover:underline"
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
          <h1 className="text-lg sm:text-xl font-semibold text-foreground">
            Plantillas IA
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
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
      await updatePromptTemplate(
        template.id,
        toPayload(template, !template.isActive),
      );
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
        <p className="text-xs text-muted-foreground">
          {templates.length} plantilla{templates.length === 1 ? "" : "s"} en esta
          marca
        </p>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="bg-primary text-primary-foreground text-sm font-medium rounded-[10px] px-5 h-[42px] cursor-pointer hover:bg-primary/90 transition-colors duration-200"
        >
          Nueva plantilla
        </button>
      </div>

      {errorMsg !== "" && (
        <p className="text-sm text-destructive font-medium">{errorMsg}</p>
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
              className="flex flex-col gap-3 rounded-[22px] border border-border bg-card p-5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-foreground dark:bg-accent/10 dark:text-foreground">
                      {template.category}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        template.isActive
                          ? "bg-accent/15 text-foreground dark:bg-accent/10 dark:text-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {template.isActive ? "Activa" : "Inactiva"}
                    </span>
                  </div>
                  <h2 className="mt-2 truncate text-sm font-semibold text-foreground">
                    {template.name}
                  </h2>
                  {template.description !== null &&
                    template.description.trim() !== "" && (
                      <p className="mt-1 text-xs text-muted-foreground">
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
                  className="text-xs font-medium rounded-[10px] px-4 h-[36px] cursor-pointer text-foreground/80 hover:bg-muted transition-colors"
                >
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggle(template)}
                  className="text-xs font-medium rounded-[10px] px-4 h-[36px] cursor-pointer text-foreground hover:bg-muted dark:text-foreground dark:hover:bg-muted transition-colors"
                >
                  {template.isActive ? "Desactivar" : "Activar"}
                </button>
                {confirmingId === template.id ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleDelete(template.id)}
                      className="text-xs font-medium rounded-[10px] px-4 h-[36px] cursor-pointer bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-colors"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingId(null)}
                      className="text-xs font-medium rounded-[10px] px-4 h-[36px] cursor-pointer text-muted-foreground hover:bg-muted dark:text-muted-foreground dark:hover:bg-muted transition-colors"
                    >
                      Cancelar
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingId(template.id)}
                    className="text-xs font-medium rounded-[10px] px-4 h-[36px] cursor-pointer text-destructive hover:bg-destructive/10 transition-colors"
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
    <div className="rounded-[12px] bg-muted/60 px-3 py-2 dark:bg-muted/40">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-muted-foreground">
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
    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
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
    <div className="flex flex-col items-center gap-3 rounded-[22px] border border-border bg-card px-6 py-12 text-center shadow-xs">
      <h2 className="text-base font-semibold text-foreground">
        Aún no hay plantillas
      </h2>
      <p className="max-w-xl text-sm text-muted-foreground">
        Crea una plantilla para reutilizar instrucciones de texto y media, o
        carga las sugeridas para empezar más rápido.
      </p>
      <button
        type="button"
        onClick={onSeed}
        disabled={seeding}
        className="bg-primary text-primary-foreground text-sm font-medium rounded-[10px] px-5 h-[42px] cursor-pointer hover:bg-primary/90 transition-colors disabled:opacity-50"
      >
        {seeding ? "Cargando…" : "Cargar plantillas sugeridas"}
      </button>
    </div>
  );
}

function toPayload(
  template: PromptTemplate,
  isActive = template.isActive,
): PromptTemplatePayload {
  return {
    name: template.name,
    category: template.category,
    description: template.description,
    textPrompt: template.textPrompt,
    mediaPrompt: template.mediaPrompt,
    defaultPlatform: template.defaultPlatform,
    defaultFormat: template.defaultFormat,
    defaultMediaType: template.defaultMediaType,
    isActive,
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
    <div className="bg-card border border-border rounded-[22px] p-8 shadow-xs text-center">
      {children ?? (
        <p className="text-sm text-muted-foreground">{text}</p>
      )}
    </div>
  );
}
