"use client";

import { Suspense, use, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  variantToCopy,
  type GeneratedVariant,
  type GenerateMediaResponse,
} from "@/features/ai/api";
import { AiAssistantPanel } from "@/features/ai/components/AiAssistantPanel";
import {
  CopyGeneratorPanel,
  type CopySelection,
} from "@/features/ai/components/CopyGeneratorPanel";
import { MediaGeneratorPanel } from "@/features/ai/components/MediaGeneratorPanel";
import { getPromptTemplatesCached } from "@/features/prompts/api";
import {
  getPublicationCached,
  invalidatePublications,
  updateDraft,
} from "@/features/publications/api";
import {
  PublicationForm,
  type PublicationFormHandle,
} from "@/features/publications/components/PublicationForm";
import { PublicationStatusBadge } from "@/features/publications/components/StatusBadges";
import { Button } from "@/shared/components/ui/button";
import type {
  CreatePublicationFormInput,
  UpdateDraftFormInput,
} from "@/features/publications/schemas";

/**
 * Edición de un borrador: ideas de texto, generación de media independiente y
 * formulario para guardar. Los canales y el flujo siguen viviendo en el detalle.
 */
export function PublicationEditor({ id }: { id: string }) {
  return (
    <Suspense
      fallback={
        <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-8 shadow-xs text-center">
          <p className="text-sm text-gray-500 dark:text-gray-400">Cargando borrador…</p>
        </div>
      }
    >
      <EditorInner id={id} />
    </Suspense>
  );
}

function EditorInner({ id }: { id: string }) {
  const router = useRouter();
  const publication = use(getPublicationCached(id, 0));
  const templates = use(getPromptTemplatesCached(publication.brandId));
  const formRef = useRef<PublicationFormHandle>(null);
  const detailHref = `/dashboard/publications/${id}`;

  const handleMediaGenerated = (media: GenerateMediaResponse): void => {
    formRef.current?.setMedia({
      mediaUrl: media.url,
      mediaType: media.mediaType,
      modelMedia: media.model,
    });
  };

  const handleCopySelected = (selection: CopySelection): void => {
    const prompt = selection.prompt.trim();
    formRef.current?.setText({
      title: selection.variant.title,
      copy: variantToCopy(selection.variant),
      ...(prompt === "" ? {} : { originalPrompt: prompt }),
    });
  };

  const handleSave = async (
    data: CreatePublicationFormInput | UpdateDraftFormInput,
  ): Promise<void> => {
    await updateDraft(id, {
      originalPrompt: data.originalPrompt,
      title: data.title,
      copy: data.copy,
      mediaUrl: data.mediaUrl,
      mediaType: data.mediaType,
      modelMedia: data.modelMedia,
    });
    invalidatePublications();
    router.replace(detailHref);
  };

  if (publication.status !== "DRAFT") {
    return (
      <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-8 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-lg font-semibold text-[#083A3D] dark:text-white sm:text-xl">
            Solo se editan borradores
          </h1>
          <PublicationStatusBadge status={publication.status} />
        </div>
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
          Esta publicación ya entró al flujo de aprobación o publicación. Revisa
          sus canales y estado en el detalle.
        </p>
        <Button asChild variant="primary" size="sm" className="mt-4">
          <Link href={detailHref}>Volver al detalle</Link>
        </Button>
      </div>
    );
  }

  const activeTemplate = templates.find(
    (template) =>
      template.id === publication.promptTemplateId && template.isActive,
  );
  const draftVariant: GeneratedVariant = {
    title: publication.title?.trim() || "Borrador actual",
    copy: publication.copy,
    hashtags: [],
    cta: "",
    mediaPrompt: "",
    altText: "",
  };

  return (
    <div className="flex flex-col gap-5 pb-6">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-lg sm:text-xl font-semibold text-[#083A3D] dark:text-white">
            Editar borrador
          </h1>
          <PublicationStatusBadge status={publication.status} />
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
          Misma vista que crear: ajusta el texto y la media; los canales y el
          flujo se gestionan en su detalle.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="flex flex-col gap-5">
          <AiAssistantPanel
            key={publication.brandId}
            brandId={publication.brandId}
            hideAgent
          />
          <CopyGeneratorPanel
            key={`copy-${publication.id}`}
            brandId={publication.brandId}
            templates={templates}
            onSelect={handleCopySelected}
            initialBrief={publication.originalPrompt}
            initialTemplateId={activeTemplate?.id ?? ""}
            initialMediaType={publication.mediaType}
            initialVariants={[draftVariant]}
          />
          <MediaGeneratorPanel
            key={`media-${publication.id}`}
            brandId={publication.brandId}
            onGenerated={handleMediaGenerated}
          />
        </div>
        <div
          id="publication-form"
          className="scroll-mt-6 bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-6 shadow-xs"
        >
          <div className="mb-4">
            <h2 className="text-base font-semibold text-[#083A3D] dark:text-white">
              Datos de la publicación
            </h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Ajusta el texto y la media del borrador manualmente.
            </p>
          </div>
          <PublicationForm
            mode="edit"
            brandId={publication.brandId}
            initial={{
              originalPrompt: publication.originalPrompt,
              title: publication.title ?? "",
              copy: publication.copy,
              mediaUrl: publication.mediaUrl,
              mediaType: publication.mediaType,
              modelMedia: publication.modelMedia ?? "",
            }}
            controllerRef={formRef}
            submitLabel="Guardar cambios"
            onSubmit={handleSave}
            onCancel={() => router.push(detailHref)}
          />
        </div>
      </div>
    </div>
  );
}
