"use client";

import { useState } from "react";
import type { Brand } from "@/features/brands/api";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Select } from "@/shared/components/ui/select";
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
        <p className="text-red-500 text-sm font-medium">{errorMsg}</p>
      )}

      <Field label="Nombre completo">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ej. María Fernández"
          required
        />
      </Field>

      <Field label="Correo electrónico">
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="maria@almaquinta.com"
          required={mode === "create"}
          disabled={mode === "edit"}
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
          <Input
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              mode === "create"
                ? "Mínimo 8 caracteres"
                : "Dejar vacío para mantener la actual"
            }
            required={mode === "create"}
            className="pr-20"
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
        <Select
          value={role}
          onChange={(e) => {
            const nextRole = e.target.value as CreateUserInput["role"];
            setRole(nextRole);
            if (nextRole === "MARKETING" && brandId === "") {
              setBrandId(brands[0]?.id ?? "");
            }
          }}
          disabled={isSelf}
        >
          <option value="MARKETING">Marketing</option>
          <option value="ADMIN">Administrador</option>
        </Select>
        {isSelf && (
          <span className="text-[11px] text-gray-500 dark:text-gray-400">
            No puedes cambiar tu propio rol.
          </span>
        )}
      </Field>

      {role === "MARKETING" && (
        <Field label="Marca asignada">
          <Select
            value={brandId}
            onChange={(e) => setBrandId(e.target.value)}
            disabled={brands.length <= 1 || isSelf}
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
          </Select>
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

      <div className="flex flex-wrap gap-2.5 mt-1">
        <Button type="submit" variant="primary" size="lg" disabled={saving}>
          {saving ? "Guardando…" : submitLabel}
        </Button>
        {onCancel !== undefined && (
          <Button type="button" variant="secondary" size="lg" onClick={onCancel}>
            Cancelar
          </Button>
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

