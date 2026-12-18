"use client";

import { useState } from "react";
import {
  updateBrandAiSettings,
  verifyAiProvider,
  type AiProvider,
  type BrandAiSettings,
} from "@/features/ai-settings/api";
import {
  aiSettingsFormSchema,
  buildUpdatePayload,
  buildVerifyPayload,
  toFormValues,
  type AiSettingsFormValues,
  type SecretField,
} from "@/features/ai-settings/schemas";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";

interface AiSettingsFormProps {
  readonly brandId: string;
  readonly brandName: string;
  readonly settings: BrandAiSettings;
  readonly onSaved: (settings: BrandAiSettings) => void;
}

type VerifyState =
  | { readonly status: "idle" }
  | { readonly status: "verifying" }
  | { readonly status: "ok"; readonly detail: string | null }
  | { readonly status: "error"; readonly message: string };

const IDLE: VerifyState = { status: "idle" };

/**
 * Formulario de credenciales y modelos por marca. Los secretos guardados
 * nunca se precargan: el campo queda vacío con un placeholder y, si se deja
 * así, el backend conserva el valor cifrado.
 */
export function AiSettingsForm({
  brandId,
  brandName,
  settings,
  onSaved,
}: AiSettingsFormProps) {
  const [values, setValues] = useState<AiSettingsFormValues>(() =>
    toFormValues(settings),
  );
  const [clearedSecrets, setClearedSecrets] = useState<Set<SecretField>>(
    () => new Set(),
  );
  const [verify, setVerify] = useState<Record<AiProvider, VerifyState>>({
    GEMINI: IDLE,
    FAL: IDLE,
    R2: IDLE,
  });
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  const setField = (field: keyof AiSettingsFormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    const provider = providerForField(field);
    if (provider !== null) {
      setVerify((current) => ({ ...current, [provider]: IDLE }));
    }
    setSavedMsg("");
    setErrorMsg("");
  };

  const toggleClear = (field: SecretField) => {
    setClearedSecrets((current) => {
      const next = new Set(current);
      if (next.has(field)) {
        next.delete(field);
      } else {
        next.add(field);
      }
      return next;
    });
    setVerify((current) => ({
      ...current,
      [providerForSecret(field)]: IDLE,
    }));
    setSavedMsg("");
    setErrorMsg("");
  };

  const runVerify = async (provider: AiProvider) => {
    setErrorMsg("");
    setSavedMsg("");
    setVerify((current) => ({
      ...current,
      [provider]: { status: "verifying" },
    }));
    try {
      const result = await verifyAiProvider(
        brandId,
        buildVerifyPayload(provider, values),
      );
      setVerify((current) => ({
        ...current,
        [provider]: { status: "ok", detail: result.detail },
      }));
    } catch (err: unknown) {
      setVerify((current) => ({
        ...current,
        [provider]: {
          status: "error",
          message:
            err instanceof Error ? err.message : "No se pudo verificar",
        },
      }));
    }
  };

  const handleSubmit = async (event: React.SubmitEvent) => {
    event.preventDefault();
    setErrorMsg("");
    setSavedMsg("");

    const parsed = aiSettingsFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Datos inválidos");
      return;
    }

    setSaving(true);
    try {
      const result = await updateBrandAiSettings(
        brandId,
        buildUpdatePayload(parsed.data, clearedSecrets),
      );
      setValues(toFormValues(result.settings));
      setClearedSecrets(new Set());
      setVerify({ GEMINI: IDLE, FAL: IDLE, R2: IDLE });
      setSavedMsg("Configuración guardada.");
      onSaved(result.settings);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 pb-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold text-[#083A3D] dark:text-white">
            Configuración de IA
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-2xl">
            Claves y modelos de la marca <strong>{brandName}</strong>. Los
            secretos se cifran en la base de datos; si un campo queda vacío se
            usa la variable de entorno como respaldo.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="bg-[#151717] text-white text-sm font-medium rounded-[10px] px-5 h-[42px] cursor-pointer hover:bg-[#252727] dark:bg-white dark:text-[#151717] dark:hover:bg-gray-200 transition-colors disabled:opacity-50"
        >
          {saving ? "Guardando…" : "Guardar configuración"}
        </button>
      </div>

      {errorMsg !== "" && (
        <p className="text-sm text-red-500 font-medium" role="alert">
          {errorMsg}
        </p>
      )}
      {savedMsg !== "" && (
        <p className="text-sm text-emerald-600 dark:text-emerald-400 font-medium">
          {savedMsg}
        </p>
      )}

      <ProviderCard
        title="Gemini"
        description="Generación de texto, ideas y análisis estratégico."
        configured={settings.hasGeminiApiKey}
        fallbackVariable="GEMINI_API_KEY"
        verify={verify.GEMINI}
        onVerify={() => runVerify("GEMINI")}
      >
        <SecretFieldInput
          label="API key"
          value={values.geminiApiKey}
          placeholder={
            settings.hasGeminiApiKey
              ? "•••••••• (guardada)"
              : "Configura tu API key de Gemini"
          }
          hasStored={settings.hasGeminiApiKey}
          cleared={clearedSecrets.has("geminiApiKey")}
          fallbackVariable="GEMINI_API_KEY"
          onChange={(value) => setField("geminiApiKey", value)}
          onToggleClear={() => toggleClear("geminiApiKey")}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Modelo principal">
            <Input
              value={values.geminiTextModel}
              onChange={(event) =>
                setField("geminiTextModel", event.target.value)
              }
              placeholder="gemini-3.8-flash"
            />
          </Field>
          <Field label="Modelo de respaldo">
            <Input
              value={values.geminiTextFallbackModel}
              onChange={(event) =>
                setField("geminiTextFallbackModel", event.target.value)
              }
              placeholder="gemini-3.5-flash-lite"
            />
          </Field>
        </div>
      </ProviderCard>

      <ProviderCard
        title="fal.ai"
        description="Generación de imágenes (Feed) y videos (Reel) para el modo Agente."
        configured={settings.hasFalKey}
        fallbackVariable="FAL_KEY"
        verify={verify.FAL}
        onVerify={() => runVerify("FAL")}
      >
        <SecretFieldInput
          label="API key"
          value={values.falKey}
          placeholder={
            settings.hasFalKey
              ? "•••••••• (guardada)"
              : "Configura tu API key de fal.ai"
          }
          hasStored={settings.hasFalKey}
          cleared={clearedSecrets.has("falKey")}
          fallbackVariable="FAL_KEY"
          onChange={(value) => setField("falKey", value)}
          onToggleClear={() => toggleClear("falKey")}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Modelo de imagen">
            <Input
              value={values.falImageModel}
              onChange={(event) =>
                setField("falImageModel", event.target.value)
              }
              placeholder="fal-ai/flux/schnell"
            />
          </Field>
          <Field label="Modelo de video">
            <Input
              value={values.falVideoModel}
              onChange={(event) =>
                setField("falVideoModel", event.target.value)
              }
              placeholder="fal-ai/kling-video/v3/turbo/standard/text-to-video"
            />
          </Field>
          <Field label="Intervalo de consulta (ms)">
            <Input
              value={values.falPollIntervalMs}
              onChange={(event) =>
                setField("falPollIntervalMs", event.target.value)
              }
              placeholder="2000"
              inputMode="numeric"
            />
          </Field>
          <Field label="Timeout (ms)">
            <Input
              value={values.falTimeoutMs}
              onChange={(event) =>
                setField("falTimeoutMs", event.target.value)
              }
              placeholder="600000"
              inputMode="numeric"
            />
          </Field>
        </div>
      </ProviderCard>

      <ProviderCard
        title="Cloudflare R2"
        description="Almacenamiento de la media generada y de los archivos manuales."
        configured={settings.hasR2SecretAccessKey}
        fallbackVariable="R2_SECRET_ACCESS_KEY"
        verify={verify.R2}
        onVerify={() => runVerify("R2")}
      >
        <SecretFieldInput
          label="Secret access key"
          value={values.r2SecretAccessKey}
          placeholder={
            settings.hasR2SecretAccessKey
              ? "•••••••• (guardada)"
              : "Configura tu secret access key"
          }
          hasStored={settings.hasR2SecretAccessKey}
          cleared={clearedSecrets.has("r2SecretAccessKey")}
          fallbackVariable="R2_SECRET_ACCESS_KEY"
          onChange={(value) => setField("r2SecretAccessKey", value)}
          onToggleClear={() => toggleClear("r2SecretAccessKey")}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Account ID">
            <Input
              value={values.r2AccountId}
              onChange={(event) => setField("r2AccountId", event.target.value)}
              placeholder="Cuenta de Cloudflare"
            />
          </Field>
          <Field label="Access key ID">
            <Input
              value={values.r2AccessKeyId}
              onChange={(event) =>
                setField("r2AccessKeyId", event.target.value)
              }
              placeholder="Access key de R2"
              autoComplete="off"
              spellCheck={false}
              className={inputClass}
            />
          </Field>
        </div>
        <SecretFieldInput
          label="Secret access key"
          value={values.r2SecretAccessKey}
          placeholder={
            settings.hasR2SecretAccessKey
              ? "•••••••• (guardada)"
              : "Configura tu secret access key"
          }
          hasStored={settings.hasR2SecretAccessKey}
          cleared={clearedSecrets.has("r2SecretAccessKey")}
          fallbackVariable="R2_SECRET_ACCESS_KEY"
          onChange={(value) => setField("r2SecretAccessKey", value)}
          onToggleClear={() => toggleClear("r2SecretAccessKey")}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Bucket">
            <input
              value={values.r2Bucket}
              onChange={(event) => setField("r2Bucket", event.target.value)}
              placeholder="postly-media"
              className={inputClass}
            />
          </Field>
          <Field label="URL pública base">
            <input
              value={values.r2PublicBaseUrl}
              onChange={(event) =>
                setField("r2PublicBaseUrl", event.target.value)
              }
              placeholder="https://pub-xxxx.r2.dev"
              className={inputClass}
            />
          </Field>
          <Field label="Endpoint (opcional)">
            <input
              value={values.r2Endpoint}
              onChange={(event) => setField("r2Endpoint", event.target.value)}
              placeholder="https://<account_id>.r2.cloudflarestorage.com"
              className={inputClass}
            />
          </Field>
          <Field label="Tamaño máximo de subida (bytes)">
            <input
              value={values.r2MaxUploadBytes}
              onChange={(event) =>
                setField("r2MaxUploadBytes", event.target.value)
              }
              placeholder="209715200"
              inputMode="numeric"
              className={inputClass}
            />
          </Field>
        </div>
      </ProviderCard>

      <div className="flex items-center justify-end">
        <button
          type="submit"
          disabled={saving}
          className="bg-[#151717] text-white text-sm font-medium rounded-[10px] px-5 h-[42px] cursor-pointer hover:bg-[#252727] dark:bg-white dark:text-[#151717] dark:hover:bg-gray-200 transition-colors disabled:opacity-50"
        >
          {saving ? "Guardando…" : "Guardar configuración"}
        </button>
      </div>
    </form>
  );
}

function ProviderCard({
  title,
  description,
  configured,
  fallbackVariable,
  verify,
  onVerify,
  children,
}: {
  readonly title: string;
  readonly description: string;
  readonly configured: boolean;
  readonly fallbackVariable: string;
  readonly verify: VerifyState;
  readonly onVerify: () => void;
  readonly children: React.ReactNode;
}) {
  return (
    <section className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-5 shadow-xs flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-[#083A3D] dark:text-white">
              {title}
            </h2>
            <span
              className={`text-[11px] font-medium rounded-full px-2 py-0.5 ${
                configured
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                  : "bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-gray-300"
              }`}
            >
              {configured ? "Clave guardada" : `Respaldo ${fallbackVariable}`}
            </span>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {description}
          </p>
        </div>
        <div className="flex flex-col items-start sm:items-end gap-1">
          <Button variant="ghost" size="sm" className="border border-gray-200 dark:border-[#2d374e]"
            type="button"
            onClick={onVerify}
            disabled={verify.status === "verifying"}
          >
            {verify.status === "verifying"
              ? "Verificando…"
              : "Probar conexión"}
          </Button>
          {verify.status === "ok" && (
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Conexión verificada
              {verify.detail !== null ? `: ${verify.detail}` : ""}
            </p>
          )}
          {verify.status === "error" && (
            <p className="text-xs font-medium text-red-500 max-w-xs text-right">
              {verify.message}
            </p>
          )}
        </div>
      </div>
      {children}
    </section>
  );
}

function SecretFieldInput({
  label,
  value,
  placeholder,
  hasStored,
  cleared,
  fallbackVariable,
  onChange,
  onToggleClear,
}: {
  readonly label: string;
  readonly value: string;
  readonly placeholder: string;
  readonly hasStored: boolean;
  readonly cleared: boolean;
  readonly fallbackVariable: string;
  readonly onChange: (value: string) => void;
  readonly onToggleClear: () => void;
}) {
  return (
    <Field label={label}>
      <div className="flex gap-2">
        <Input
          value={cleared ? "" : value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          type="password"
          autoComplete="off"
          spellCheck={false}
          disabled={cleared}
          className={`${inputClass} flex-1`}
        />
        {hasStored && (
          <button
            type="button"
            onClick={onToggleClear}
            className="shrink-0 text-xs font-medium rounded-[10px] px-3 h-[46px] cursor-pointer border border-gray-200 dark:border-[#2d374e] text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#2d374e] transition-colors"
          >
            {cleared ? "Deshacer" : "Limpiar"}
          </button>
        )}
      </div>
      <span className="text-[11px] text-gray-500 dark:text-gray-400">
        {cleared
          ? `Se usará ${fallbackVariable} del entorno.`
          : hasStored
            ? "Hay una clave cifrada. Escribe otra para reemplazarla o déjala vacía para conservarla."
            : "Se guarda cifrada con AES-256-GCM."}
      </span>
    </Field>
  );
}

function Field({
  label,
  children,
}: {
  readonly label: string;
  readonly children: React.ReactNode;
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

function providerForField(
  field: keyof AiSettingsFormValues,
): AiProvider | null {
  if (field.startsWith("gemini")) return "GEMINI";
  if (field.startsWith("fal")) return "FAL";
  if (field.startsWith("r2")) return "R2";
  return null;
}

function providerForSecret(field: SecretField): AiProvider {
  if (field === "geminiApiKey") return "GEMINI";
  if (field === "falKey") return "FAL";
  return "R2";
}

const inputClass =
  "rounded-[10px] border-[1.5px] border-[#ecedec] dark:border-slate-700 px-3 h-[46px] focus:outline-none focus:border-[#2d79f3] bg-transparent text-[#151717] dark:text-white text-sm w-full placeholder:text-gray-400 dark:placeholder:text-slate-300/80";
