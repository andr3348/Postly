"use client";

import Image from "next/image";
import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type Ref,
} from "react";
import {
  createPublicationFormSchema,
  publicationMediaSchema,
  type CreatePublicationFormInput,
  type PublicationMedia,
  updateDraftFormSchema,
  type UpdateDraftFormInput,
} from "@/features/publications/schemas";
import {
  MAX_PUBLICATION_IMAGE_BYTES,
  MAX_PUBLICATION_VIDEO_BYTES,
  uploadMedia,
} from "@/features/uploads/api";

export interface PublicationFormHandle {
  /** Inserta la media generada por IA sin remontar el formulario. */
  setMedia(media: {
    readonly mediaUrl: string;
    readonly mediaType: PublicationMedia;
    readonly modelMedia?: string;
  }): void;
}

interface PublicationFormProps {
  /** `create` parsea con `createPublicationFormSchema`; `edit` con `updateDraftFormSchema`. */
  readonly mode: "create" | "edit";
  /** Permite al paso de media actualizar el formulario de forma imperativa. */
  readonly controllerRef?: Ref<PublicationFormHandle>;
  /** Solo se usa al crear: va en el parse y falla si está vacío. */
  readonly brandId?: string;
  readonly initial?: Partial<
    Pick<
      CreatePublicationFormInput,
      | "originalPrompt"
      | "title"
      | "copy"
      | "mediaUrl"
      | "mediaType"
      | "modelMedia"
    >
  >;
  readonly submitLabel: string;
  /** El caller hace la mutación (y la invalidación del caché). */
  readonly onSubmit: (data: CreatePublicationFormInput | UpdateDraftFormInput) => Promise<unknown>;
  readonly onCancel?: () => void;
}

/** Formulario de publicación (crear borrador o editar borrador según `mode`). */
export function PublicationForm({
  mode,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  brandId,
  controllerRef,
}: PublicationFormProps) {
  const [originalPrompt, setOriginalPrompt] = useState(initial?.originalPrompt ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [copy, setCopy] = useState(initial?.copy ?? "");
  const [mediaUrl, setMediaUrl] = useState(initial?.mediaUrl ?? "");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  // El backend fuerza mediaUrl y defaultea mediaType a IMAGE; la UI lo refleja.
  const [mediaType, setMediaType] = useState<PublicationMedia>(initial?.mediaType ?? "IMAGE");
  // Modelo de fal que generó la media (para la biblioteca); se limpia al subir manual.
  const [modelMedia, setModelMedia] = useState(initial?.modelMedia ?? "");
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Permite que el paso 2 (generar media) actualice la media sin remontar el
  // formulario y sin perder los cambios de texto que el usuario ya haya hecho.
  useImperativeHandle(
    controllerRef,
    () => ({
      setMedia(media) {
        setMediaUrl(media.mediaUrl);
        setMediaType(media.mediaType);
        setModelMedia(media.modelMedia ?? "");
        setMediaFile(null);
        if (fileInputRef.current !== null) fileInputRef.current.value = "";
      },
    }),
    [],
  );

  const objectUrl = useMemo(
    () => (mediaFile === null ? null : URL.createObjectURL(mediaFile)),
    [mediaFile],
  );
  useEffect(
    () => () => {
      if (objectUrl !== null) URL.revokeObjectURL(objectUrl);
    },
    [objectUrl],
  );

  const previewUrl =
    objectUrl ?? (mediaUrl.trim() === "" ? null : mediaUrl.trim());
  const previewType: PublicationMedia =
    mediaFile?.type.startsWith("video/") === true ? "VIDEO" : mediaType;

  const handleMediaFile = (file: File | null) => {
    if (file === null) return;
    const isVideo =
      file.type.startsWith("video/") || /\.(mp4|mov|webm)$/i.test(file.name);
    const maxBytes = isVideo
      ? MAX_PUBLICATION_VIDEO_BYTES
      : MAX_PUBLICATION_IMAGE_BYTES;
    if (
      file.type !== "" &&
      file.type !== "application/octet-stream" &&
      !file.type.startsWith("image/") &&
      !isVideo
    ) {
      setErrorMsg("La media debe ser una imagen o un video.");
      return;
    }
    if (file.size > maxBytes) {
      setErrorMsg(
        isVideo
          ? "El video no puede superar los 100 MB."
          : "La imagen no puede superar los 25 MB.",
      );
      return;
    }
    setErrorMsg("");
    setMediaFile(file);
    setMediaType(isVideo ? "VIDEO" : "IMAGE");
    // La subida manual no tiene modelo de IA: deja de aparecer en la biblioteca.
    setModelMedia("");
  };

  const removeMedia = () => {
    setMediaFile(null);
    setMediaUrl("");
    setModelMedia("");
    if (fileInputRef.current !== null) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.SubmitEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (mode === "create" && (brandId === undefined || brandId === "")) {
      setErrorMsg("Selecciona una marca en el switcher (o crea una)");
      return;
    }
    if (copy.trim() === "") {
      setErrorMsg("La descripción es obligatoria");
      return;
    }
    if (mode === "create" && mediaFile === null && mediaUrl.trim() === "") {
      setErrorMsg("Adjunta una imagen o video para la publicación");
      return;
    }

    setSaving(true);
    try {
      let nextMediaUrl = mediaUrl.trim();
      let nextMediaType = mediaType;
      if (mediaFile !== null) {
        const uploaded = await uploadMedia(
          mediaFile,
          "publication-media",
          brandId,
        );
        nextMediaUrl = uploaded.url;
        nextMediaType = uploaded.mediaType;
      }

      const draftValues = {
        originalPrompt: emptyToUndefined(originalPrompt),
        // Vacío → `null` en el schema: en edición, borra el título guardado.
        title: title,
        copy: copy,
        mediaUrl: nextMediaUrl === "" ? undefined : nextMediaUrl,
        mediaType: nextMediaType,
        modelMedia:
          mode === "create"
            ? emptyToUndefined(modelMedia)
            : emptyToNull(modelMedia),
      };
      const parsed =
        mode === "create"
          ? createPublicationFormSchema.safeParse({
              brandId: brandId ?? "",
              ...draftValues,
            })
          : updateDraftFormSchema.safeParse(draftValues);

      if (!parsed.success) {
        setErrorMsg(parsed.error.issues[0]?.message ?? "Datos inválidos");
        return;
      }

      await onSubmit(parsed.data);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      {errorMsg !== "" && (
        <p className="text-red-500 text-sm text-center font-medium">{errorMsg}</p>
      )}
      <Field label="Título (opcional)">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Título breve para identificar la publicación…"
          maxLength={200}
          className={inputClass}
        />
      </Field>
      <Field label="Descripción">
        <textarea
          value={copy}
          onChange={(e) => setCopy(e.target.value)}
          placeholder="Escribe la descripción que se publicará…"
          rows={4}
          required
          className={areaClass}
        />
      </Field>
      <Field label="Prompt original (contexto IA, opcional)">
        <textarea
          value={originalPrompt}
          onChange={(e) => setOriginalPrompt(e.target.value)}
          placeholder="Indicación con la que se generó el contenido…"
          rows={2}
          className={areaClass}
        />
      </Field>
      <Field label="Media (imagen o video)">
        <div className="flex flex-col gap-2">
          {previewUrl !== null && (
            <div className="relative overflow-hidden rounded-xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-[#2c364d]/50">
              {previewType === "VIDEO" ? (
                <video
                  src={previewUrl}
                  controls
                  className="max-h-64 w-full object-contain"
                />
              ) : (
                <Image
                  src={previewUrl}
                  alt="Vista previa de la publicación"
                  width={640}
                  height={360}
                  unoptimized
                  className="max-h-64 w-full object-contain"
                />
              )}
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
            onChange={(e) => handleMediaFile(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-gray-600 dark:text-gray-300 file:mr-3 file:rounded-lg file:border-0 file:bg-[#f1f5f9] file:px-3 file:py-2 file:text-xs file:font-medium file:text-[#083A3D] dark:file:bg-[#2c364d] dark:file:text-white cursor-pointer"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-gray-500 dark:text-gray-400">
              Imagen hasta 25 MB · video hasta 100 MB. Se guarda en R2.
            </span>
            {previewUrl !== null && (
              <button
                type="button"
                onClick={removeMedia}
                className="text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
              >
                Quitar media
              </button>
            )}
          </div>
        </div>
      </Field>
      <Field label="Tipo de media">
        <select
          value={mediaType}
          onChange={(e) => {
            const parsed = publicationMediaSchema.safeParse(e.target.value);
            if (parsed.success) setMediaType(parsed.data);
          }}
          className={inputClass}
        >
          <option value="IMAGE">Imagen</option>
          <option value="VIDEO">Video</option>
        </select>
      </Field>
      <div className="flex gap-2.5 mt-1">
        <button
          type="submit"
          disabled={saving}
          className="bg-[#151717] text-white text-sm font-medium rounded-[10px] px-6 h-[44px] cursor-pointer hover:bg-[#252727] transition-colors duration-200 disabled:opacity-50"
        >
          {saving ? "Guardando…" : submitLabel}
        </button>
        {onCancel !== undefined && (
          <button
            type="button"
            onClick={onCancel}
            className="text-sm font-medium rounded-[10px] px-6 h-[44px] cursor-pointer text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#2d374e] transition-colors duration-200"
          >
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}

function emptyToUndefined(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

/** En edición, `null` limpia el modelo de media guardado. */
function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[#151717] dark:text-gray-200 font-semibold text-sm">{label}</span>
      {children}
    </label>
  );
}

const inputClass =
  "rounded-[10px] border-[1.5px] border-[#ecedec] dark:border-slate-700 px-3 h-[46px] focus:outline-none focus:border-[#2d79f3] bg-transparent text-[#151717] dark:text-white text-sm w-full placeholder:text-gray-400 dark:placeholder:text-slate-300/80";

const areaClass =
  "rounded-[10px] border-[1.5px] border-[#ecedec] dark:border-slate-700 px-3 py-2.5 focus:outline-none focus:border-[#2d79f3] bg-transparent text-[#151717] dark:text-white text-sm w-full placeholder:text-gray-400 dark:placeholder:text-slate-300/80";
