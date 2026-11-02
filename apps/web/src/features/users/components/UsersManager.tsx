"use client";

import Link from "next/link";
import { Suspense, use, useCallback, useState } from "react";
import { ROLE_LABEL } from "@/features/auth/role-label";
import { useSessionUser } from "@/features/auth/session";
import {
  createUser,
  getUsersCached,
  invalidateUsers,
  useUsersVersion,
} from "@/features/users/api";
import type { CreateUserInput, ManagedUser } from "@/features/users/schemas";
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
  const [showCreate, setShowCreate] = useState(false);

  const closeCreate = useCallback(() => setShowCreate(false), []);

  const handleCreate = async (data: CreateUserInput) => {
    await createUser(data);
    setShowCreate(false);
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
            Crea las cuentas del equipo. Solo los administradores ven esta vista.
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
          submitLabel="Crear usuario"
          onSubmit={handleCreate}
          onCancel={closeCreate}
        />
      </Modal>

      {users.length === 0 ? (
        <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-8 shadow-xs text-center">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Sin usuarios todavía. Crea la primera cuenta para el equipo.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] shadow-xs overflow-hidden">
          <div className="hidden md:grid grid-cols-[1.6fr_2fr_1fr_1fr] gap-4 px-6 py-3 text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-[#2d374e]">
            <span>Usuario</span>
            <span>Correo</span>
            <span>Rol</span>
            <span>Creado</span>
          </div>

          {users.map((user) => (
            <UserRow key={user.id} user={user} isCurrent={user.id === currentUserId} />
          ))}
        </div>
      )}
    </div>
  );
}

function UserRow({ user, isCurrent }: { user: ManagedUser; isCurrent: boolean }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-[1.6fr_2fr_1fr_1fr] gap-3 md:gap-4 px-5 sm:px-6 py-4 border-b border-gray-100 dark:border-[#2d374e] last:border-b-0">
      <div className="flex items-center gap-3 min-w-0">
        <span className="w-9 h-9 rounded-full bg-[#083A3D] dark:bg-[#394560] text-white flex items-center justify-center text-xs font-semibold shrink-0">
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
          <span className="text-xs text-gray-500 dark:text-gray-400 md:hidden truncate">
            {user.email}
          </span>
        </div>
      </div>

      <span className="hidden md:flex items-center text-sm text-gray-600 dark:text-gray-300 truncate">
        {user.email}
      </span>

      <div className="flex items-center gap-2">
        <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${roleBadgeClass(user.role)}`}>
          {ROLE_LABEL[user.role]}
        </span>
        <span className="text-xs text-gray-500 dark:text-gray-400 md:hidden">
          · {formatDate(user.createdAt)}
        </span>
      </div>

      <span className="hidden md:flex items-center text-xs text-gray-500 dark:text-gray-400">
        {formatDate(user.createdAt)}
      </span>
    </div>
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

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
}

function roleBadgeClass(role: ManagedUser["role"]): string {
  return role === "ADMIN"
    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
    : "bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400";
}
