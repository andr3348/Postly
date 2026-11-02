"use client";

import Link from "next/link";
import { Suspense, use, useCallback, useEffect, useState } from "react";
import { ROLE_LABEL } from "@/features/auth/role-label";
import { useSessionUser } from "@/features/auth/session";
import { getBrandsCached } from "@/features/brands/api";
import {
  createUser,
  deactivateUser,
  getUsersCached,
  invalidateUsers,
  listUserAudit,
  reactivateUser,
  useUsersVersion,
} from "@/features/users/api";
import type {
  CreateUserInput,
  ManagedUser,
  UserAuditEvent,
} from "@/features/users/schemas";
import { UserForm } from "@/features/users/components/UserForm";
import { Modal } from "@/shared/components/Modal";

export function UsersManager() {
  const user = useSessionUser();

  if (user === null) {
    return <LoadingCard message="Verificando permisos…" />;
  }

  if (user.role !== "ADMIN") {
    return <AccessDenied />;
  }

  return (
    <Suspense fallback={<LoadingCard message="Cargando usuarios…" />}>
      <UsersContent currentUserId={user.id} />
    </Suspense>
  );
}

function UsersContent({ currentUserId }: { currentUserId: string }) {
  const version = useUsersVersion();
  return <UsersContentInner key={version} currentUserId={currentUserId} />;
}

function UsersContentInner({ currentUserId }: { currentUserId: string }) {
  const { users } = use(getUsersCached());
  const { brands } = use(getBrandsCached());
  const brandNameById = new Map(
    brands.map((brand) => [brand.id, brand.name] as const),
  );
  const [showCreate, setShowCreate] = useState(false);
  const [deactivating, setDeactivating] = useState<ManagedUser | null>(null);
  const [reactivating, setReactivating] = useState<ManagedUser | null>(null);
  const [auditing, setAuditing] = useState<ManagedUser | null>(null);

  const closeCreate = useCallback(() => setShowCreate(false), []);
  const closeDeactivate = useCallback(() => setDeactivating(null), []);
  const closeReactivate = useCallback(() => setReactivating(null), []);
  const closeAudit = useCallback(() => setAuditing(null), []);

  const handleCreate = async (data: CreateUserInput) => {
    await createUser(data);
    setShowCreate(false);
    invalidateUsers();
  };

  const handleDeactivate = async (id: string, reason: string | null) => {
    await deactivateUser(id, reason);
    setDeactivating(null);
    invalidateUsers();
  };

  const handleReactivate = async (id: string) => {
    await reactivateUser(id);
    setReactivating(null);
    invalidateUsers();
  };

  return (
    <div className="flex flex-col gap-5 pb-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold text-[#083A3D] dark:text-white">
            Usuarios
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Crea cuentas, asígnalas a una marca y desactívalas sin borrar su
            historial. Solo los administradores ven esta vista.
          </p>
        </div>
        {!showCreate && (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="self-start sm:self-auto bg-[#151717] text-white text-sm font-medium rounded-[10px] px-5 h-[42px] cursor-pointer hover:bg-[#252727] dark:bg-white dark:text-[#151717] dark:hover:bg-gray-200 transition-colors duration-200"
          >
            Nuevo usuario
          </button>
        )}
      </div>

      <Modal title="Nuevo usuario" open={showCreate} onClose={closeCreate}>
        <UserForm
          brands={brands}
          submitLabel="Crear usuario"
          onSubmit={handleCreate}
          onCancel={closeCreate}
        />
      </Modal>

      {deactivating !== null && (
        <DeactivateUserDialog
          user={deactivating}
          onClose={closeDeactivate}
          onConfirm={handleDeactivate}
        />
      )}

      {reactivating !== null && (
        <ReactivateUserDialog
          user={reactivating}
          onClose={closeReactivate}
          onConfirm={handleReactivate}
        />
      )}

      {auditing !== null && (
        <UserAuditDialog user={auditing} onClose={closeAudit} />
      )}

      {users.length === 0 ? (
        <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-8 shadow-xs text-center">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Sin usuarios todavía. Crea la primera cuenta para el equipo.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] shadow-xs overflow-hidden">
          <div className="hidden lg:grid grid-cols-[1.5fr_1.8fr_0.9fr_1.1fr_auto] gap-4 px-6 py-3 text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-[#2d374e]">
            <span>Usuario</span>
            <span>Correo</span>
            <span>Rol</span>
            <span>Estado</span>
            <span className="text-right">Acciones</span>
          </div>

          {users.map((user) => (
            <UserRow
              key={user.id}
              user={user}
              brandName={
                user.brandId === null
                  ? "Global"
                  : (brandNameById.get(user.brandId) ?? "Marca no disponible")
              }
              isCurrent={user.id === currentUserId}
              onDeactivate={() => setDeactivating(user)}
              onReactivate={() => setReactivating(user)}
              onAudit={() => setAuditing(user)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface UserRowProps {
  readonly user: ManagedUser;
  readonly brandName: string;
  readonly isCurrent: boolean;
  readonly onDeactivate: () => void;
  readonly onReactivate: () => void;
  readonly onAudit: () => void;
}

function UserRow({
  user,
  brandName,
  isCurrent,
  onDeactivate,
  onReactivate,
  onAudit,
}: UserRowProps) {
  return (
    <div
      className={`grid grid-cols-1 lg:grid-cols-[1.5fr_1.8fr_0.9fr_1.1fr_auto] gap-3 lg:gap-4 px-5 sm:px-6 py-4 border-b border-gray-100 dark:border-[#2d374e] last:border-b-0 ${
        user.isActive ? "" : "bg-gray-50/70 dark:bg-slate-900/20"
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <span
          className={`w-9 h-9 rounded-full text-white flex items-center justify-center text-xs font-semibold shrink-0 ${
            user.isActive
              ? "bg-[#083A3D] dark:bg-[#394560]"
              : "bg-gray-400 dark:bg-slate-600"
          }`}
        >
          {initials(user.name)}
        </span>
        <div className="flex flex-col min-w-0">
          <span className="flex items-center gap-2 text-sm font-medium text-[#083A3D] dark:text-white truncate">
            <span className="truncate">{user.name}</span>
            {isCurrent && (
              <span className="text-[10px] font-semibold bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-gray-300 px-2 py-0.5 rounded-full shrink-0">
                Tú
              </span>
            )}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400 lg:hidden truncate">
            {user.email}
          </span>
          <span className="text-[11px] text-gray-400 dark:text-gray-500 truncate">
            {brandName}
          </span>
        </div>
      </div>

      <span className="hidden lg:flex items-center text-sm text-gray-600 dark:text-gray-300 truncate">
        {user.email}
      </span>

      <div className="flex items-center">
        <span
          className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${roleBadgeClass(user.role)}`}
        >
          {ROLE_LABEL[user.role]}
        </span>
      </div>

      <div className="flex flex-col gap-1">
        <span
          className={`self-start text-[11px] font-semibold px-2.5 py-1 rounded-full ${statusBadgeClass(user.isActive)}`}
        >
          {user.isActive ? "Activo" : "Inactivo"}
        </span>
        {!user.isActive && (
          <span className="text-[11px] text-gray-500 dark:text-gray-400">
            {deactivationDetail(user)}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-start lg:justify-end gap-1.5">
        <button
          type="button"
          onClick={onAudit}
          className="text-[11px] font-medium rounded-lg px-3 h-8 cursor-pointer text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#2d374e] transition-colors"
        >
          Historial
        </button>
        {user.isActive ? (
          <button
            type="button"
            onClick={onDeactivate}
            disabled={isCurrent}
            title={
              isCurrent
                ? "No puedes desactivar tu propia cuenta"
                : "Desactivar cuenta"
            }
            className="text-[11px] font-medium rounded-lg px-3 h-8 cursor-pointer text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Desactivar
          </button>
        ) : (
          <button
            type="button"
            onClick={onReactivate}
            className="text-[11px] font-medium rounded-lg px-3 h-8 cursor-pointer text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40 transition-colors"
          >
            Reactivar
          </button>
        )}
      </div>
    </div>
  );
}

function DeactivateUserDialog({
  user,
  onClose,
  onConfirm,
}: {
  readonly user: ManagedUser;
  readonly onClose: () => void;
  readonly onConfirm: (id: string, reason: string | null) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: React.SubmitEvent) => {
    event.preventDefault();
    setErrorMsg("");
    setSaving(true);
    try {
      await onConfirm(user.id, reason.trim() === "" ? null : reason);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "No se pudo desactivar el usuario",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Desactivar usuario" open onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {errorMsg !== "" && (
          <p className="text-red-500 text-sm text-center font-medium">
            {errorMsg}
          </p>
        )}
        <p className="text-sm text-gray-600 dark:text-gray-300">
          <span className="font-semibold">{user.name}</span> dejará de poder
          iniciar sesión y sus sesiones activas se cerrarán. La cuenta y todo su
          historial se conservan.
        </p>
        <label className="flex flex-col gap-1">
          <span className="text-[#151717] dark:text-gray-200 font-semibold text-sm">
            Motivo (opcional)
          </span>
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            maxLength={500}
            placeholder="Ej. Baja temporal del equipo"
            className="rounded-[10px] border-[1.5px] border-[#ecedec] dark:border-slate-700 px-3 py-2.5 focus:outline-none focus:border-[#2d79f3] bg-transparent text-[#151717] dark:text-white text-sm w-full placeholder:text-gray-400 dark:placeholder:text-slate-300/80"
          />
        </label>
        <div className="flex gap-2.5">
          <button
            type="submit"
            disabled={saving}
            className="bg-red-600 text-white text-sm font-medium rounded-[10px] px-6 h-[44px] cursor-pointer hover:bg-red-700 transition-colors duration-200 disabled:opacity-50"
          >
            {saving ? "Desactivando…" : "Desactivar usuario"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-medium rounded-[10px] px-6 h-[44px] cursor-pointer text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#2d374e] transition-colors duration-200"
          >
            Cancelar
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ReactivateUserDialog({
  user,
  onClose,
  onConfirm,
}: {
  readonly user: ManagedUser;
  readonly onClose: () => void;
  readonly onConfirm: (id: string) => Promise<void>;
}) {
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const handleConfirm = async () => {
    setErrorMsg("");
    setSaving(true);
    try {
      await onConfirm(user.id);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "No se pudo reactivar el usuario",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Reactivar usuario" open onClose={onClose}>
      <div className="flex flex-col gap-4">
        {errorMsg !== "" && (
          <p className="text-red-500 text-sm text-center font-medium">
            {errorMsg}
          </p>
        )}
        <p className="text-sm text-gray-600 dark:text-gray-300">
          La cuenta de <span className="font-semibold">{user.name}</span> volverá
          a estar activa y podrá iniciar sesión con sus credenciales actuales.
        </p>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={saving}
            className="bg-emerald-600 text-white text-sm font-medium rounded-[10px] px-6 h-[44px] cursor-pointer hover:bg-emerald-700 transition-colors duration-200 disabled:opacity-50"
          >
            {saving ? "Reactivando…" : "Reactivar usuario"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-medium rounded-[10px] px-6 h-[44px] cursor-pointer text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#2d374e] transition-colors duration-200"
          >
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  );
}

function UserAuditDialog({
  user,
  onClose,
}: {
  readonly user: ManagedUser;
  readonly onClose: () => void;
}) {
  const [events, setEvents] = useState<UserAuditEvent[] | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    listUserAudit(user.id)
      .then(({ events: loaded }) => {
        if (active) setEvents(loaded);
      })
      .catch((err: unknown) => {
        if (active) {
          setErrorMsg(
            err instanceof Error ? err.message : "No se pudo cargar el historial",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [user.id]);

  return (
    <Modal title={`Historial de ${user.name}`} open onClose={onClose}>
      <div className="flex flex-col gap-3">
        {errorMsg !== "" && (
          <p className="text-red-500 text-sm font-medium">{errorMsg}</p>
        )}
        {events === null && errorMsg === "" && (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Cargando historial…
          </p>
        )}
        {events !== null && events.length === 0 && (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Sin eventos registrados.
          </p>
        )}
        {events !== null && events.length > 0 && (
          <ol className="flex flex-col gap-2">
            {events.map((event) => (
              <li
                key={event.id}
                className="rounded-xl border border-gray-100 dark:border-[#2d374e] px-3 py-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-[#083A3D] dark:text-white">
                    {auditActionLabel(event.action)}
                  </span>
                  <span className="text-[11px] text-gray-500 dark:text-gray-400 shrink-0">
                    {formatDateTime(event.createdAt)}
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  Por {event.actorName ?? "Sistema"}
                </p>
                {event.reason !== null && event.reason !== "" && (
                  <p className="text-xs text-gray-600 dark:text-gray-300 mt-1">
                    Motivo: {event.reason}
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
    </Modal>
  );
}

function LoadingCard({ message }: { message: string }) {
  return (
    <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-8 shadow-xs text-center">
      <p className="text-sm text-gray-500 dark:text-gray-400">{message}</p>
    </div>
  );
}

function AccessDenied() {
  return (
    <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-8 shadow-xs text-center flex flex-col items-center gap-3">
      <h1 className="text-lg font-semibold text-[#083A3D] dark:text-white">
        Solo administradores
      </h1>
      <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md">
        La gestión de usuarios está reservada al rol Administrador. El backend
        también rechaza esta operación para cualquier otra cuenta.
      </p>
      <Link
        href="/dashboard"
        className="text-sm font-medium text-[#2070d6] dark:text-[#4294f8] hover:underline"
      >
        Volver al dashboard
      </Link>
    </div>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part.charAt(0).toUpperCase()).join("") || "U";
}

const dateFormatter = new Intl.DateTimeFormat("es-PE", { dateStyle: "medium" });
const dateTimeFormatter = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium",
  timeStyle: "short",
});

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateTimeFormatter.format(date);
}

function deactivationDetail(user: ManagedUser): string {
  const actor = user.deactivatedBy?.name;
  const date = user.deactivatedAt === null ? null : formatDate(user.deactivatedAt);
  if (actor !== undefined && date !== null) return `${actor} · ${date}`;
  if (actor !== undefined) return `Por ${actor}`;
  if (date !== null) return `El ${date}`;
  return "Sin detalle";
}

function roleBadgeClass(role: ManagedUser["role"]): string {
  return role === "ADMIN"
    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
    : "bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400";
}

function statusBadgeClass(isActive: boolean): string {
  return isActive
    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
    : "bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-gray-300";
}

function auditActionLabel(action: UserAuditEvent["action"]): string {
  if (action === "CREATED") return "Cuenta creada";
  if (action === "DEACTIVATED") return "Cuenta desactivada";
  return "Cuenta reactivada";
}
