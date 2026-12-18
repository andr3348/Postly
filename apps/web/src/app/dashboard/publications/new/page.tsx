"use client";

import {
  Suspense,
  use,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import {
  variantToCopy,
  type AiGenerationFormat,
  type AiGenerationMediaType,
  type GenerateMediaResponse,
} from "@/features/ai/api";
import {
  CopyGeneratorPanel,
  type CopySelection,
} from "@/features/ai/components/CopyGeneratorPanel";
import { MediaGeneratorPanel } from "@/features/ai/components/MediaGeneratorPanel";
import { useBrand } from "@/features/brands/BrandContext";
import { getPromptTemplatesCached, type PromptTemplate } from "@/features/prompts/api";
import {
  consumeIdeaHandoff,
  type IdeaHandoff,
} from "@/features/ideas/handoff";
import { logIdeaMetric } from "@/features/ideas/metrics";
import {
  createPublication,
  invalidatePublications,
} from "@/features/publications/api";
import {
  PublicationForm,
  type PublicationFormHandle,
} from "@/features/publications/components/PublicationForm";
import type {
  CreatePublicationFormInput,
  UpdateDraftFormInput,
} from "@/features/publications/schemas";

interface TextDraft {
  readonly brandId: string;
  readonly title: string;
  readonly copy: string;
  readonly prompt: string;
  readonly model: string;
  readonly mediaPrompt: string;
  readonly format: AiGenerationFormat | "";
  readonly mediaType: AiGenerationMediaType | "";
  readonly templateId: string;
  readonly templateMediaPrompt: string;
}

/**
 * Flujo de presentación en dos pasos: primero el texto y luego la media.
 * Recién al final se crea el DRAFT con ambos. El modo agente encadenado queda
 * solo como API para producción.
 */
export default function NewPublicationPage() {
  const { selectedId } = useBrand();
  // `selectedId` sale de localStorage: en SSR siempre es null y en cliente
  // puede traer marca guardada. Hasta hidratar se muestra esqueleto para que
  // el HTML coincida con el del servidor.
  const mounted = useSyncExternalStore(
    subscribeToMount,
    getMountedSnapshot,
    getServerSnapshot,
  );

  return (
    <div className="flex flex-col gap-5 pb-6">
      <div>
        <h1 className="text-lg sm:text-xl font-semibold text-[#083A3D] dark:text-white">
          Nueva publicación
        </h1>
        <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
          Genera el texto, luego la media y guarda el borrador. Los canales y el
          flujo se gestionan en su detalle.
        </p>
      </div>

      {!mounted ? (
        <WorkspaceSkeleton />
      ) : selectedId === null ? (
        <div className="rounded-[22px] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          Selecciona una marca en el switcher para empezar.
        </div>
      ) : (
        <Suspense fallback={<WorkspaceSkeleton />}>
          <TemplatesLoader brandId={selectedId} />
        </Suspense>
      )}
    </div>
  );
}

function TemplatesLoader({ brandId }: { brandId: string }) {
  const templates = use(getPromptTemplatesCached(brandId));
  return (
    <PublicationWorkspace key={brandId} brandId={brandId} templates={templates} />
  );
}

function PublicationWorkspace({
  brandId,
  templates,
}: {
  brandId: string;
  templates: readonly PromptTemplate[];
}) {
  const router = useRouter();
  const [text, setText] = useState<TextDraft | null>(null);
  const [textRevision, setTextRevision] = useState(0);
  // Handoff de un solo uso desde `/dashboard/ideas` (?idea=1). Se lee en un
  // efecto (tras hidratar) para no romper el SSR: servidor y primer render
  // coinciden, y el prefill entra con un remontaje del panel.
  const [handoff, setHandoff] = useState<IdeaHandoff | null>(null);
  const formRef = useRef<PublicationFormHandle>(null);

  useEffect(() => {
    const next = readIdeaHandoff(brandId);
    if (next === null) return;
    // Sincroniza el handoff de `sessionStorage` (sistema externo) tras
    // hidratar; el prefill entra con un remontaje del panel.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHandoff(next);
    // Limpia `?idea=1` (reemplazo sin navegación).
    router.replace("/dashboard/publications/new");
  }, [brandId, router]);

  // El borrador pertenece a una marca: solo se reutiliza si coincide con la
  // marca activa, para no prellenar el formulario con contenido de otra marca.
  const activeText =
    text !== null && text.brandId === brandId ? text : null;

  const handleSelectCopy = (selection: CopySelection): void => {
    setText({
      brandId,
      title: selection.variant.title,
      copy: variantToCopy(selection.variant),
      prompt: selection.prompt,
      model: selection.model,
      mediaPrompt: selection.variant.mediaPrompt,
      format: selection.format,
      mediaType: selection.mediaType,
      templateId: selection.templateId,
      templateMediaPrompt: selection.templateMediaPrompt,
    });
    setTextRevision((value) => value + 1);
  };

  const handleMediaGenerated = (media: GenerateMediaResponse): void => {
    formRef.current?.setMedia({
      mediaUrl: media.url,
      mediaType: media.mediaType,
      modelMedia: media.model,
    });
  };

  const handleCreate = async (
    data: CreatePublicationFormInput | UpdateDraftFormInput,
  ): Promise<void> => {
    if (data.copy === undefined || data.mediaUrl === undefined) {
      throw new Error("Falta el texto o la URL de media");
    }
    const created = await createPublication({
      brandId,
      originalPrompt: data.originalPrompt,
      title: data.title,
      copy: data.copy,
      mediaUrl: data.mediaUrl,
      mediaType: data.mediaType,
      modelText: activeText?.model,
      modelMedia: data.modelMedia ?? undefined,
      promptTemplateId:
        activeText?.templateId === "" ? undefined : activeText?.templateId,
    });
    invalidatePublications();
    if (handoff !== null) {
      logIdeaMetric(
        "draft_created",
        brandId,
        Date.now() - handoff.chatStartedAt,
        created.id,
      );
    }
    router.replace(`/dashboard/publications/${created.id}`);
  };

  const mediaPrompt =
    activeText?.mediaPrompt.trim() !== "" &&
    activeText?.mediaPrompt !== undefined
      ? activeText.mediaPrompt
      : (activeText?.templateMediaPrompt ?? "");

  return (
    <>
      {handoff !== null && (
        <div className="rounded-[16px] border border-[#dce8e6] bg-[#f7fbfa] px-4 py-3 text-xs text-[#0f766e] dark:border-[#2d374e] dark:bg-[#1d2433] dark:text-[#7dd3c7]">
          Idea importada del chat: revisa el brief y pulsa “Generar texto”
          cuando esté listo.
        </div>
      )}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <CopyGeneratorPanel
          key={handoff === null ? brandId : `idea-${brandId}`}
          brandId={brandId}
          templates={templates}
          onSelect={handleSelectCopy}
          initialBrief={handoff?.brief ?? ""}
          initialTemplateId={handoff?.templateId ?? ""}
          initialPlatform={handoff?.platform ?? ""}
          initialFormat={handoff?.format ?? ""}
          initialMediaType={handoff?.mediaType ?? ""}
        />
        <MediaGeneratorPanel
          key={`media-${textRevision}-${brandId}`}
          brandId={brandId}
          defaultPrompt={mediaPrompt}
          defaultFormat={
            activeText?.format === "" ? undefined : activeText?.format
          }
          defaultMediaType={
            activeText?.mediaType === "" ? undefined : activeText?.mediaType
          }
          onGenerated={handleMediaGenerated}
        />
      </div>

      <div
        id="publication-form"
        className="scroll-mt-6 bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-6 shadow-xs"
      >
        <div className="mb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#083A3D] text-xs font-semibold text-white dark:bg-[#7dd3c7] dark:text-[#083A3D]">
              3
            </span>
            <h2 className="text-base font-semibold text-[#083A3D] dark:text-white">
              Revisar y guardar
            </h2>
          </div>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            Ajusta el texto y la media; el borrador se crea con lo que ves aquí.
          </p>
        </div>
        <PublicationForm
          key={`form-${textRevision}-${brandId}`}
          mode="create"
          brandId={brandId}
          initial={{
            originalPrompt: activeText?.prompt ?? "",
            title: activeText?.title ?? "",
            copy: activeText?.copy ?? "",
          }}
          controllerRef={formRef}
          submitLabel="Crear borrador"
          onSubmit={handleCreate}
        />
      </div>
    </>
  );
}

/**
 * Consume el handoff de Ideas (lo borra de `sessionStorage`). Solo aplica si
 * la URL trae `?idea=` y la marca coincide; en otro caso se descarta.
 * Debe llamarse en un efecto, nunca durante el render (SSR-safe).
 */
function readIdeaHandoff(brandId: string): IdeaHandoff | null {
  if (typeof window === "undefined") return null;
  if (!window.location.search.includes("idea=")) return null;
  const handoff = consumeIdeaHandoff();
  if (handoff === null || handoff.brandId !== brandId) return null;
  return handoff;
}

function WorkspaceSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <div className="min-h-[420px] animate-pulse rounded-[22px] bg-gray-100 dark:bg-slate-800" />
      <div className="min-h-[420px] animate-pulse rounded-[22px] bg-gray-100 dark:bg-slate-800" />
    </div>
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
