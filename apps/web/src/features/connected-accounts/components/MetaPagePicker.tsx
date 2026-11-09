"use client";

import { useState } from "react";
import type { MetaOAuthSession } from "@/features/connected-accounts/api";

interface MetaPagePickerProps {
  readonly session: MetaOAuthSession;
  onSubmit(pageId: string): Promise<void>;
  readonly onCancel: () => void;
}

/**
 * Selector de página tras volver del diálogo de Meta.
 * Solo muestra nombres/IDs e IG vinculado: los Page tokens nunca llegan aquí.
 */
export function MetaPagePicker({ session, onSubmit, onCancel }: MetaPagePickerProps) {
  const [selectedId, setSelectedId] = useState(session.pages[0]?.id ?? "");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (event: React.SubmitEvent) => {
    event.preventDefault();
    if (selectedId === "") {
      setErrorMsg("Elige una página para continuar");
      return;
    }
    setSaving(true);
    setErrorMsg("");
    try {
      await onSubmit(selectedId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo guardar la conexión");
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <p className="text-xs text-muted-foreground bg-muted dark:bg-muted/60 border border-border rounded-[10px] px-3 py-2">
        Elige la página que publicará. Las cuentas de Meta deben estar
        conectadas: Instagram se habilita después desde su tarjeta.
      </p>
      {errorMsg !== "" && (
        <p className="text-red-500 text-sm text-center font-medium">{errorMsg}</p>
      )}

      <div className="flex flex-col gap-2">
        {session.pages.map((page) => {
          const selected = selectedId === page.id;
          return (
            <label
              key={page.id}
              className={`flex items-start gap-3 border rounded-[12px] px-3 py-3 cursor-pointer transition-colors ${
                selected
                  ? "border-accent bg-accent/15"
                  : "border-border dark:border-border hover:bg-muted dark:hover:bg-muted"
              }`}
            >
              <input
                type="radio"
                name="meta-page"
                value={page.id}
                checked={selected}
                onChange={() => setSelectedId(page.id)}
                className="mt-0.5 accent-accent"
              />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-foreground truncate">
                  {page.name}
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  {page.id}
                </span>
                <span className="block text-[11px] mt-0.5 text-muted-foreground">
                  {page.instagram
                    ? `Instagram: @${page.instagram.username}`
                    : "Sin Instagram vinculado"}
                </span>
              </span>
            </label>
          );
        })}
      </div>

      <div className="flex gap-2.5 mt-1">
        <button
          type="submit"
          disabled={saving || session.pages.length === 0}
          className="bg-primary text-primary-foreground text-sm font-medium rounded-[10px] px-6 h-[44px] cursor-pointer hover:bg-primary/90 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? "Guardando…" : "Guardar conexión"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="text-sm font-medium rounded-[10px] px-6 h-[44px] cursor-pointer text-muted-foreground hover:bg-muted dark:text-muted-foreground dark:hover:bg-muted transition-colors duration-200"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
