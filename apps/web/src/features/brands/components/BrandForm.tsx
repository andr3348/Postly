"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { brandFormSchema, type BrandFormInput } from "@/features/brands/schemas";
import {
  MAX_BRAND_LOGO_BYTES,
  uploadMedia,
} from "@/features/uploads/api";

interface BrandFormProps {
  /** Solo en edición; organiza la key de R2 por marca. */
  readonly brandId?: string;
  readonly initial?: Partial<BrandFormInput>;
  readonly submitLabel: string;
  readonly onSubmit: (data: BrandFormInput) => Promise<void>;
  readonly onCancel?: () => void;
}

/** Formulario crear/editar marca (estilos del resto del dashboard). */
export function BrandForm({
  brandId,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: BrandFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [logoUrl, setLogoUrl] = useState(initial?.logoUrl ?? "");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [websiteUrl, setWebsiteUrl] = useState(initial?.websiteUrl ?? "");
  const [aiTone, setAiTone] = useState(initial?.aiTone ?? "");
  const [aiBrandVoice, setAiBrandVoice] = useState(initial?.aiBrandVoice ?? "");
  const [aiTargetAudience, setAiTargetAudience] = useState(initial?.aiTargetAudience ?? "");
  const [hashtags, setHashtags] = useState((initial?.defaultHashtags ?? []).join(", "));
  const [brandColors, setBrandColors] = useState<string[]>(
    initial?.brandColors ?? [],
  );
  const [visualStyle, setVisualStyle] = useState(initial?.visualStyle ?? "");
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Preview del archivo elegido; se revoca cuando cambia o se desmonta.
  const objectUrl = useMemo(
    () => (logoFile === null ? null : URL.createObjectURL(logoFile)),
    [logoFile],
  );
  useEffect(
    () => () => {
      if (objectUrl !== null) URL.revokeObjectURL(objectUrl);
    },
    [objectUrl],
  );
  const previewUrl =
    objectUrl ?? (logoUrl.trim() === "" ? null : logoUrl.trim());

  const handleLogoFile = (file: File | null) => {
    if (file === null) return;
    if (
      file.type !== "" &&
      file.type !== "application/octet-stream" &&
      !file.type.startsWith("image/")
    ) {
      setErrorMsg("El logo debe ser una imagen.");
      return;
    }
    if (file.size > MAX_BRAND_LOGO_BYTES) {
      setErrorMsg("El logo no puede superar los 5 MB.");
      return;
    }
    setErrorMsg("");
    setLogoFile(file);
  };

  const removeLogo = () => {
    setLogoFile(null);
    setLogoUrl("");
    if (fileInputRef.current !== null) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.SubmitEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const base = {
      name,
      logoUrl: emptyToUndefined(logoUrl),
      websiteUrl: emptyToUndefined(websiteUrl),
      aiTone: emptyToUndefined(aiTone),
      aiBrandVoice: emptyToUndefined(aiBrandVoice),
      aiTargetAudience: emptyToUndefined(aiTargetAudience),
      defaultHashtags: hashtags
        .split(",")
        .map((tag) => tag.trim())
        .filter((tag) => tag !== ""),
      brandColors,
      visualStyle: emptyToNull(visualStyle),
    };
    const preliminary = brandFormSchema.safeParse(base);
    if (!preliminary.success) {
      setErrorMsg(preliminary.error.issues[0]?.message ?? "Datos inválidos");
      return;
    }

    setSaving(true);
    try {
      let nextLogoUrl =
        logoUrl.trim() === "" ? null : logoUrl.trim();
      if (logoFile !== null) {
        const uploaded = await uploadMedia(logoFile, "brand-logo", brandId);
        nextLogoUrl = uploaded.url;
      }

      const parsed = brandFormSchema.safeParse({
        ...base,
        logoUrl: nextLogoUrl,
      });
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
      <Field label="Nombre">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ej. Alma Quinta"
          required
          className={inputClass}
        />
      </Field>
      <Field label="Logo de la marca">
        <div className="flex items-center gap-3">
          <div className="w-20 h-20 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 flex items-center justify-center overflow-hidden shrink-0">
            {previewUrl === null ? (
              <span className="text-xl font-semibold text-gray-400 dark:text-gray-500">
                {name.trim().charAt(0).toUpperCase() || "?"}
              </span>
            ) : (
              <Image
                src={previewUrl}
                alt="Vista previa del logo"
                width={80}
                height={80}
                unoptimized
                className="w-full h-full object-cover"
              />
            )}
          </div>
          <div className="flex-1 min-w-0 flex flex-col gap-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(e) => handleLogoFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-gray-600 dark:text-gray-300 file:mr-3 file:rounded-lg file:border-0 file:bg-[#f1f5f9] file:px-3 file:py-2 file:text-xs file:font-medium file:text-[#083A3D] dark:file:bg-[#2c364d] dark:file:text-white cursor-pointer"
            />
            <span className="text-[11px] text-gray-500 dark:text-gray-400">
              PNG, JPG, WebP o GIF · máximo 5 MB. Se guarda en R2.
            </span>
            {previewUrl !== null && (
              <button
                type="button"
                onClick={removeLogo}
                className="self-start text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
              >
                Quitar logo
              </button>
            )}
          </div>
        </div>
      </Field>
      <Field label="Sitio web (URL)">
        <input
          value={websiteUrl}
          onChange={(e) => setWebsiteUrl(e.target.value)}
          placeholder="https://…"
          className={inputClass}
        />
      </Field>
      <Field label="Tono de IA">
        <input
          value={aiTone}
          onChange={(e) => setAiTone(e.target.value)}
          placeholder="Profesional y persuasivo"
          className={inputClass}
        />
      </Field>
      <Field label="Voz de marca (contexto IA)">
        <textarea
          value={aiBrandVoice}
          onChange={(e) => setAiBrandVoice(e.target.value)}
          placeholder="Identidad de la marca…"
          rows={2}
          className={areaClass}
        />
      </Field>
      <Field label="Audiencia objetivo (contexto IA)">
        <textarea
          value={aiTargetAudience}
          onChange={(e) => setAiTargetAudience(e.target.value)}
          placeholder="Segmento al que se dirige…"
          rows={2}
          className={areaClass}
        />
      </Field>
      <Field label="Hashtags (separados por comas)">
        <input
          value={hashtags}
          onChange={(e) => setHashtags(e.target.value)}
          placeholder="#Marketing, #Arequipa"
          className={inputClass}
        />
      </Field>
      <Field label="Paleta de marca (contexto IA)">
        <div className="flex flex-col gap-2">
          {brandColors.map((color, index) => (
            <div key={index} className="flex items-center gap-2">
              <input
                type="color"
                value={isHexColor(color) ? color : "#083A3D"}
                onChange={(e) =>
                  setBrandColors(replaceAt(brandColors, index, e.target.value))
                }
                aria-label={`Color ${index + 1}`}
                className="h-[46px] w-12 shrink-0 cursor-pointer rounded-[10px] border-[1.5px] border-[#ecedec] bg-transparent p-1 dark:border-slate-700"
              />
              <input
                value={color}
                onChange={(e) =>
                  setBrandColors(replaceAt(brandColors, index, e.target.value))
                }
                placeholder="#083A3D"
                className={inputClass}
              />
              <button
                type="button"
                onClick={() =>
                  setBrandColors(brandColors.filter((_, i) => i !== index))
                }
                className="shrink-0 text-[11px] font-medium text-red-600 hover:underline dark:text-red-400 cursor-pointer"
              >
                Quitar
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setBrandColors([...brandColors, "#083A3D"])}
            disabled={brandColors.length >= 12}
            className="self-start text-[11px] font-medium text-[#083A3D] hover:underline disabled:cursor-not-allowed disabled:opacity-40 dark:text-[#7dd3c7] cursor-pointer"
          >
            Agregar color
          </button>
          <span className="text-[11px] text-gray-500 dark:text-gray-400">
            {brandColors.length} de 12 colores · formato hex (#RRGGBB).
          </span>
        </div>
      </Field>
      <Field label="Estilo visual (contexto IA)">
        <textarea
          value={visualStyle}
          onChange={(e) => setVisualStyle(e.target.value)}
          placeholder="Fotografía luminosa, tonos cálidos, composición minimalista…"
          rows={3}
          maxLength={2000}
          className={areaClass}
        />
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

function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function isHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

function replaceAt(values: readonly string[], index: number, next: string): string[] {
  return values.map((value, i) => (i === index ? next : value));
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
