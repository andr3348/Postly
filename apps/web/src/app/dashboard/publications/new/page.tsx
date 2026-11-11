"use client";

import { useRef, useState } from "react";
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
}

/**
 * Flujo de presentación en dos pasos: primero el texto y luego la media.
 * Recién al final se crea el DRAFT con ambos. El modo agente encadenado queda
 * solo como API para producción.
 */
export default function NewPublicationPage() {
  const router = useRouter();
  const { selectedId } = useBrand();
  const [text, setText] = useState<TextDraft | null>(null);
  const [textRevision, setTextRevision] = useState(0);
  const formRef = useRef<PublicationFormHandle>(null);

  // El borrador pertenece a una marca: solo se reutiliza si coincide con la
  // marca activa, para no prellenar el formulario con contenido de otra marca.
  const activeText =
    text !== null && text.brandId === selectedId ? text : null;

  const handleSelectCopy = (selection: CopySelection): void => {
    if (selectedId === null) return;
    setText({
      brandId: selectedId,
      title: selection.variant.title,
      copy: variantToCopy(selection.variant),
      prompt: selection.prompt,
      model: selection.model,
      mediaPrompt: selection.variant.mediaPrompt,
      format: selection.format,
      mediaType: selection.mediaType,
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
    if (selectedId === null) {
      throw new Error("Selecciona una marca en el switcher (o crea una)");
    }
    // Al crear el schema exige copy y mediaUrl: el guard lo hace explícito.
    if (data.copy === undefined || data.mediaUrl === undefined) {
      throw new Error("Falta el texto o la URL de media");
    }
    const created = await createPublication({
      brandId: selectedId,
      originalPrompt: data.originalPrompt,
      title: data.title,
      copy: data.copy,
      mediaUrl: data.mediaUrl,
      mediaType: data.mediaType,
      modelText: activeText?.model,
      modelMedia: data.modelMedia ?? undefined,
    });
    invalidatePublications();
    router.replace(`/dashboard/publications/${created.id}`);
  };

  return (
    <div className="flex flex-col gap-5 pb-6">
      <div>
        <h1 className="text-lg sm:text-xl font-semibold text-[#083A3D] dark:text-white">
          Nueva publicación
        </h1>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
          Genera el texto, luego la media y guarda el borrador. Los canales y el
          flujo se gestionan en su detalle.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <CopyGeneratorPanel
          key={selectedId ?? "no-brand"}
          brandId={selectedId}
          onSelect={handleSelectCopy}
        />
        <MediaGeneratorPanel
          key={`media-${textRevision}-${selectedId ?? "no-brand"}`}
          brandId={selectedId}
          defaultPrompt={activeText?.mediaPrompt ?? ""}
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
          key={`form-${textRevision}-${selectedId ?? "no-brand"}`}
          mode="create"
          brandId={selectedId ?? undefined}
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
    </div>
  );
}
