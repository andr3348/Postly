"use client";

import { useState } from "react";
import type { PromptTemplatePayload } from "@/features/prompts/api";
import {
  promptTemplateFormSchema,
  type PromptTemplateFormInput,
} from "@/features/prompts/schemas";
import {
  publicationFormatSchema,
  publicationMediaSchema,
  publicationPlatformSchema,
} from "@/features/publications/schemas";

interface PromptFormProps {
  readonly initial?: Partial<PromptTemplateFormInput>;
  readonly submitLabel: string;
  readonly onSubmit: (data: PromptTemplatePayload) => Promise<void>;
  readonly onCancel?: () => void;
}

const CATEGORY_SUGGESTIONS = [
  "Lanzamiento",
  "Promoción",
  "Educativo",
  "Testimonio",
  "Evento",
] as const;

export function PromptForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: PromptFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [textPrompt, setTextPrompt] = useState(initial?.textPrompt ?? "");
  const [mediaPrompt, setMediaPrompt] = useState(initial?.mediaPrompt ?? "");
  const [defaultPlatform, setDefaultPlatform] = useState(
    initial?.defaultPlatform ?? "",
  );
  const [defaultFormat, setDefaultFormat] = useState(
    initial?.defaultFormat ?? "",
  );
  const [defaultMediaType, setDefaultMediaType] = useState(
    initial?.defaultMediaType ?? "",
  );
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);
  const [sortOrder, setSortOrder] = useState(String(initial?.sortOrder ?? 0));
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: React.SubmitEvent) => {
    event.preventDefault();
    setErrorMsg("");

    const parsed = promptTemplateFormSchema.safeParse({
      name,
      category,
      description: emptyToUndefined(description),
      textPrompt,
      mediaPrompt,
      defaultPlatform: optionalEnum(defaultPlatform, publicationPlatformSchema),
      defaultFormat: optionalEnum(defaultFormat, publicationFormatSchema),
      defaultMediaType: optionalEnum(defaultMediaType, publicationMediaSchema),
      isActive,
      sortOrder: Number.parseInt(sortOrder, 10),
    });

    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Datos inválidos");
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        name: parsed.data.name,
        category: parsed.data.category,
        description: parsed.data.description,
        textPrompt: parsed.data.textPrompt,
        mediaPrompt: parsed.data.mediaPrompt,
        defaultPlatform: parsed.data.defaultPlatform,
        defaultFormat: parsed.data.defaultFormat,
        defaultMediaType: parsed.data.defaultMediaType,
        isActive: parsed.data.isActive,
        sortOrder: parsed.data.sortOrder,
      });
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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Nombre">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ej. Lanzamiento de producto"
            maxLength={100}
            required
            className={inputClass}
          />
        </Field>
        <Field label="Categoría">
          <input
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            placeholder="Ej. Lanzamiento"
            maxLength={100}
            list="prompt-template-categories"
            required
            className={inputClass}
          />
          <datalist id="prompt-template-categories">
            {CATEGORY_SUGGESTIONS.map((suggestion) => (
              <option key={suggestion} value={suggestion} />
            ))}
          </datalist>
        </Field>
      </div>

      <Field label="Descripción (opcional)">
        <input
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Para qué sirve esta plantilla…"
          maxLength={1000}
          className={inputClass}
        />
      </Field>

      <Field label="Prompt de texto">
        <textarea
          value={textPrompt}
          onChange={(event) => setTextPrompt(event.target.value)}
          placeholder="Instrucciones para el copy: enfoque, estructura, CTA…"
          rows={4}
          maxLength={10000}
          required
          className={areaClass}
        />
      </Field>

      <Field label="Prompt de media">
        <textarea
          value={mediaPrompt}
          onChange={(event) => setMediaPrompt(event.target.value)}
          placeholder="Instrucciones para la imagen o video: estilo, composición, formato…"
          rows={4}
          maxLength={10000}
          required
          className={areaClass}
        />
      </Field>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label="Plataforma por defecto">
          <select
            value={defaultPlatform}
            onChange={(event) => setDefaultPlatform(event.target.value)}
            className={inputClass}
          >
            <option value="">Sin definir</option>
            <option value="FACEBOOK">Facebook</option>
            <option value="INSTAGRAM">Instagram</option>
            <option value="LINKEDIN">LinkedIn</option>
            <option value="TIKTOK">TikTok</option>
          </select>
        </Field>
        <Field label="Formato por defecto">
          <select
            value={defaultFormat}
            onChange={(event) => setDefaultFormat(event.target.value)}
            className={inputClass}
          >
            <option value="">Sin definir</option>
            <option value="FEED">Feed</option>
            <option value="REEL">Reel</option>
          </select>
        </Field>
        <Field label="Media por defecto">
          <select
            value={defaultMediaType}
            onChange={(event) => setDefaultMediaType(event.target.value)}
            className={inputClass}
          >
            <option value="">Sin definir</option>
            <option value="IMAGE">Imagen</option>
            <option value="VIDEO">Video</option>
          </select>
        </Field>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <Field label="Orden">
          <input
            type="number"
            min={0}
            max={10000}
            value={sortOrder}
            onChange={(event) => setSortOrder(event.target.value)}
            className={`${inputClass} w-24`}
          />
        </Field>
        <label className="flex items-center gap-2 pb-2.5 text-sm font-medium text-[#151717] dark:text-gray-200">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-[#083A3D] focus:ring-[#2d79f3]"
          />
          Activa
        </label>
      </div>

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

function optionalEnum<T extends string>(
  value: string,
  schema: { safeParse: (input: unknown) => { success: boolean } },
): T | undefined {
  if (value === "") return undefined;
  const parsed = schema.safeParse(value);
  return parsed.success ? (value as T) : undefined;
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[#151717] dark:text-gray-200 font-semibold text-sm">
        {label}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  "rounded-[10px] border-[1.5px] border-[#ecedec] dark:border-slate-700 px-3 h-[46px] focus:outline-none focus:border-[#2d79f3] bg-transparent text-[#151717] dark:text-white text-sm w-full placeholder:text-gray-400 dark:placeholder:text-slate-300/80";

const areaClass =
  "rounded-[10px] border-[1.5px] border-[#ecedec] dark:border-slate-700 px-3 py-2.5 focus:outline-none focus:border-[#2d79f3] bg-transparent text-[#151717] dark:text-white text-sm w-full placeholder:text-gray-400 dark:placeholder:text-slate-300/80";
