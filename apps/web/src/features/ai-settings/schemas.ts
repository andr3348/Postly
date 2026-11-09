import { z } from "zod";
import type {
  AiProvider,
  BrandAiSettings,
  UpdateBrandAiSettingsPayload,
  VerifyAiProviderPayload,
} from "./api";

export type SecretField =
  | "geminiApiKey"
  | "falKey"
  | "r2SecretAccessKey";

const optionalText = (max: number) => z.string().trim().max(max);

const optionalUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((value) => value === "" || isSafeHttpsUrl(value), {
    message:
      "Debe ser una URL HTTPS pública, sin IPs privadas ni puertos distintos de 443.",
  });

const safePublicBaseUrl = optionalUrl.refine(
  (value) => value === "" || !isR2PrivateEndpoint(value),
  {
    message: "La URL pública no puede apuntar al endpoint S3 privado de R2.",
  },
);

const optionalPositiveInt = (max: number) =>
  z
    .string()
    .trim()
    .refine(
      (value) =>
        value === "" ||
        (/^\d+$/.test(value) &&
          Number.isSafeInteger(Number(value)) &&
          Number(value) > 0 &&
          Number(value) <= max),
      { message: `Debe ser un entero positivo ≤ ${max}.` },
    );

export const aiSettingsFormSchema = z.object({
  geminiApiKey: z.string().max(8000),
  geminiTextModel: optionalText(200),
  geminiTextFallbackModel: optionalText(200),
  falKey: z.string().max(8000),
  falImageModel: optionalText(200),
  falVideoModel: optionalText(200),
  falPollIntervalMs: optionalPositiveInt(60_000),
  falTimeoutMs: optionalPositiveInt(900_000),
  r2AccountId: optionalText(200),
  r2AccessKeyId: optionalText(500),
  r2SecretAccessKey: z.string().max(8000),
  r2Bucket: optionalText(200),
  r2PublicBaseUrl: safePublicBaseUrl,
  r2Endpoint: optionalUrl,
  r2MaxUploadBytes: optionalPositiveInt(2_147_483_647),
});

export type AiSettingsFormValues = z.infer<typeof aiSettingsFormSchema>;

export function emptySettingsForm(): AiSettingsFormValues {
  return {
    geminiApiKey: "",
    geminiTextModel: "",
    geminiTextFallbackModel: "",
    falKey: "",
    falImageModel: "",
    falVideoModel: "",
    falPollIntervalMs: "",
    falTimeoutMs: "",
    r2AccountId: "",
    r2AccessKeyId: "",
    r2SecretAccessKey: "",
    r2Bucket: "",
    r2PublicBaseUrl: "",
    r2Endpoint: "",
    r2MaxUploadBytes: "",
  };
}

export function toFormValues(settings: BrandAiSettings): AiSettingsFormValues {
  return {
    geminiApiKey: "",
    geminiTextModel: settings.geminiTextModel ?? "",
    geminiTextFallbackModel: settings.geminiTextFallbackModel ?? "",
    falKey: "",
    falImageModel: settings.falImageModel ?? "",
    falVideoModel: settings.falVideoModel ?? "",
    falPollIntervalMs:
      settings.falPollIntervalMs === null
        ? ""
        : String(settings.falPollIntervalMs),
    falTimeoutMs:
      settings.falTimeoutMs === null ? "" : String(settings.falTimeoutMs),
    r2AccountId: settings.r2AccountId ?? "",
    r2AccessKeyId: settings.r2AccessKeyId ?? "",
    r2SecretAccessKey: "",
    r2Bucket: settings.r2Bucket ?? "",
    r2PublicBaseUrl: settings.r2PublicBaseUrl ?? "",
    r2Endpoint: settings.r2Endpoint ?? "",
    r2MaxUploadBytes:
      settings.r2MaxUploadBytes === null
        ? ""
        : String(settings.r2MaxUploadBytes),
  };
}

/** Construye el payload de guardado con la semántica undefined/null. */
export function buildUpdatePayload(
  values: AiSettingsFormValues,
  clearedSecrets: ReadonlySet<SecretField>,
): UpdateBrandAiSettingsPayload {
  return {
    geminiApiKey: secretValue(
      "geminiApiKey",
      values.geminiApiKey,
      clearedSecrets,
    ),
    geminiTextModel: textValue(values.geminiTextModel),
    geminiTextFallbackModel: textValue(values.geminiTextFallbackModel),
    falKey: secretValue("falKey", values.falKey, clearedSecrets),
    falImageModel: textValue(values.falImageModel),
    falVideoModel: textValue(values.falVideoModel),
    falPollIntervalMs: intValue(values.falPollIntervalMs),
    falTimeoutMs: intValue(values.falTimeoutMs),
    r2AccountId: textValue(values.r2AccountId),
    r2AccessKeyId: textValue(values.r2AccessKeyId),
    r2SecretAccessKey: secretValue(
      "r2SecretAccessKey",
      values.r2SecretAccessKey,
      clearedSecrets,
    ),
    r2Bucket: textValue(values.r2Bucket),
    r2PublicBaseUrl: textValue(values.r2PublicBaseUrl),
    r2Endpoint: textValue(values.r2Endpoint),
    r2MaxUploadBytes: intValue(values.r2MaxUploadBytes),
  };
}

/**
 * Payload de prueba: solo envía valores escritos. Los campos vacíos dejan que
 * el backend use la configuración guardada o el respaldo de entorno.
 */
export function buildVerifyPayload(
  provider: AiProvider,
  values: AiSettingsFormValues,
): VerifyAiProviderPayload {
  const base = {
    provider,
    geminiApiKey: typedValue(values.geminiApiKey),
    geminiTextModel: typedValue(values.geminiTextModel),
    falKey: typedValue(values.falKey),
    r2AccountId: typedValue(values.r2AccountId),
    r2AccessKeyId: typedValue(values.r2AccessKeyId),
    r2SecretAccessKey: typedValue(values.r2SecretAccessKey),
    r2Bucket: typedValue(values.r2Bucket),
    r2PublicBaseUrl: typedValue(values.r2PublicBaseUrl),
    r2Endpoint: typedValue(values.r2Endpoint),
  };

  if (provider === "GEMINI") {
    return {
      provider,
      geminiApiKey: base.geminiApiKey,
      geminiTextModel: base.geminiTextModel,
    };
  }
  if (provider === "FAL") {
    return { provider, falKey: base.falKey };
  }
  return {
    provider,
    r2AccountId: base.r2AccountId,
    r2AccessKeyId: base.r2AccessKeyId,
    r2SecretAccessKey: base.r2SecretAccessKey,
    r2Bucket: base.r2Bucket,
    r2PublicBaseUrl: base.r2PublicBaseUrl,
    r2Endpoint: base.r2Endpoint,
  };
}

function secretValue(
  field: SecretField,
  value: string,
  clearedSecrets: ReadonlySet<SecretField>,
): string | null | undefined {
  if (clearedSecrets.has(field)) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

function textValue(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function intValue(value: string): number | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : Number(trimmed);
}

function typedValue(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

const BLOCKED_HOSTS = new Set([
  "localhost",
  "metadata",
  "metadata.google.internal",
  "instance-data",
  "instance-data.ec2.internal",
]);

const BLOCKED_HOST_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".home.arpa",
  ".lan",
];

/**
 * Espejo básico del validador del backend. La autoridad final es la API; esto
 * solo evita que el formulario acepte URLs que el servidor va a rechazar.
 */
function isR2PrivateEndpoint(value: string): boolean {
  try {
    return new URL(value).hostname
      .toLowerCase()
      .replace(/\.$/, "")
      .endsWith(".r2.cloudflarestorage.com");
  } catch {
    return false;
  }
}

function isSafeHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    if (url.username !== "" || url.password !== "") return false;
    if (url.port !== "" && url.port !== "443") return false;

    const host = url.hostname
      .toLowerCase()
      .replace(/^\[/, "")
      .replace(/\]$/, "")
      .replace(/\.$/, "");
    if (BLOCKED_HOSTS.has(host)) return false;
    if (BLOCKED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
      return false;
    }
    if (/^(0|10|127)\./.test(host)) return false;
    if (/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host)) return false;
    if (/^169\.254\./.test(host)) return false;
    if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return false;
    if (/^192\.168\./.test(host)) return false;
    if (/^198\.(18|19)\./.test(host)) return false;
    if (/^224\./.test(host)) return false;
    if (host === "::1" || host === "::") return false;
    if (host.startsWith("fe80:") || host.startsWith("fc") || host.startsWith("fd")) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
