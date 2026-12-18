"use client";

import { useState } from "react";
import type { Brand } from "@/features/brands/api";
import {
  createUserSchema,
  updateUserSchema,
  type CreateUserInput,
  type UpdateUserInput,
  type UserFormValues,
} from "@/features/users/schemas";

interface UserFormProps {
  readonly brands: readonly Brand[];
  readonly mode?: "create" | "edit";
  readonly initial?: {
    readonly name: string;
    readonly email: string;
    readonly role: CreateUserInput["role"];
    readonly brandId: string | null;
  };
  readonly isSelf?: boolean;
  /** Marca preseleccionada al crear (desde el filtro de marca del listado). */
  readonly defaultBrandId?: string;
  readonly submitLabel: string;
  readonly onSubmit: (values: UserFormValues) => Promise<void>;
  readonly onCancel?: () => void;
}

/** Formulario de alta/edición de usuarios del dashboard (solo ADMIN). */
export function UserForm({
  brands,
  mode = "create",
  initial,
  isSelf = false,
  defaultBrandId,
  submitLabel,
  onSubmit,
  onCancel,
}: UserFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<CreateUserInput["role"]>(
    initial?.role ?? "MARKETING",
  );
  const [brandId, setBrandId] = useState(
    initial?.brandId ??
      (mode === "create"
        ? defaultBrandId !== undefined &&
          brands.some((brand) => brand.id === defaultBrandId)
          ? defaultBrandId
          : (brands[0]?.id ?? "")
        : ""),
  );
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.SubmitEvent) => {
    e.preventDefault();
    setErrorMsg("");

    let values: UserFormValues;
    if (mode === "create") {
      const parsed = createUserSchema.safeParse({
        name,
        email,
        password,
        role,
        brandId,
      });
      if (!parsed.success) {
        setErrorMsg(parsed.error.issues[0]?.message ?? "Datos inválidos");
        return;
      }
      values = { ...parsed.data, brandId: parsed.data.brandId ?? "" };
    } else {
      const parsed: ReturnType<typeof updateUserSchema.safeParse> =
        updateUserSchema.safeParse({ name, role, brandId, password });
      if (!parsed.success) {
        setErrorMsg(parsed.error.issues[0]?.message ?? "Datos inválidos");
        return;
      }
      const data: UpdateUserInput = parsed.data;
      values = {
        ...data,
        brandId: data.brandId ?? "",
        email: initial?.email ?? "",
      };
    }

    setSaving(true);
    try {
      await onSubmit(values);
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

      <Field label="Nombre completo">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ej. María Fernández"
          required
          className={inputClass}
        />
      </Field>

      <Field label="Correo electrónico">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="maria@almaquinta.com"
          required={mode === "create"}
          disabled={mode === "edit"}
          className={`${inputClass} disabled:cursor-not-allowed disabled:opacity-60`}
        />
        {mode === "edit" && (
          <span className="text-[11px] text-gray-500 dark:text-gray-400">
            El correo no se puede cambiar.
          </span>
        )}
      </Field>

      <Field
        label={mode === "create" ? "Contraseña" : "Nueva contraseña (opcional)"}
      >
        <div className="relative">
          <input
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              mode === "create"
                ? "Mínimo 8 caracteres"
                : "Dejar vacío para mantener la actual"
            }
            required={mode === "create"}
            className={`${inputClass} pr-20`}
            autoComplete="new-password"
          />
          <button
            type="button"
            onClick={() => setShowPassword((current) => !current)}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-medium text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white px-2 py-1 rounded-md hover:bg-gray-100 dark:hover:bg-[#2d374e] transition-colors cursor-pointer"
          >
            {showPassword ? "Ocultar" : "Ver"}
          </button>
        </div>
      </Field>

      <Field label="Rol">
        <select
          value={role}
          onChange={(e) => {
            const nextRole = e.target.value as CreateUserInput["role"];
            setRole(nextRole);
            if (nextRole === "MARKETING" && brandId === "") {
              setBrandId(brands[0]?.id ?? "");
            }
          }}
          disabled={isSelf}
          className={`${inputClass} disabled:cursor-not-allowed disabled:opacity-60`}
        >
          <option value="MARKETING">Marketing</option>
          <option value="ADMIN">Administrador</option>
        </select>
        {isSelf && (
          <span className="text-[11px] text-gray-500 dark:text-gray-400">
            No puedes cambiar tu propio rol.
          </span>
        )}
      </Field>

      {role === "MARKETING" && (
        <Field label="Marca asignada">
          <select
            value={brandId}
            onChange={(e) => setBrandId(e.target.value)}
            disabled={brands.length <= 1 || isSelf}
            className={`${inputClass} disabled:cursor-not-allowed disabled:opacity-60`}
            required
          >
            {brands.length === 0 && (
              <option value="">No hay marcas disponibles</option>
            )}
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </select>
          {isSelf && (
            <span className="text-[11px] text-gray-500 dark:text-gray-400">
              No puedes cambiar tu propia marca.
            </span>
          )}
        </Field>
      )}

      <p className="text-[11px] text-gray-500 dark:text-gray-400">
        El usuario queda limitado a la marca elegida. Su correo es el usuario de
        acceso en <span className="font-medium">/login</span>.
      </p>

      <div className="flex gap-2.5 mt-1">
        <button
          type="submit"
          disabled={saving}
          className="bg-[#151717] text-white text-sm font-medium rounded-[10px] px-6 h-[44px] cursor-pointer hover:bg-[#252727] dark:bg-white dark:text-[#151717] dark:hover:bg-gray-200 transition-colors duration-200 disabled:opacity-50"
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

function Field({ label, children }: { label: string; children: React.ReactNode }) {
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
