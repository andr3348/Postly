"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { ROLE_LABEL } from "@/features/auth/role-label";
import {
  saveSessionUser,
  useSessionUser,
} from "@/features/auth/session";
import { getBrandsCached, useBrandsVersion } from "@/features/brands/api";
import {
  createUser,
  deactivateUser,
  getUsersCached,
  invalidateUsers,
  listUserAudit,
  reactivateUser,
  updateUser,
  useUsersVersion,
} from "@/features/users/api";
import {
  userRoleFilterSchema,
  userStatusFilterSchema,
  type ManagedUser,
  type UserAuditEvent,
  type UserFormValues,
  type UserRoleFilter,
  type UserStatusFilter,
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
  useBrandsVersion();
  const { users } = use(getUsersCached());
  const { brands } = use(getBrandsCached());
  const brandNameById = new Map(
    brands.map((brand) => [brand.id, brand.name] as const),
  );
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Filtros sincronizados con la URL (?brandId=&status=&role=), patrón de
  // PublicationsTray: sin parámetro = sin filtro; valores inválidos se ignoran.
  const rawBrandId = searchParams.get("brandId");
  const brandFilter =
    rawBrandId === null || rawBrandId === "" || rawBrandId === "ALL"
      ? "ALL"
      : rawBrandId === "GLOBAL" ||
          brands.some((brand) => brand.id === rawBrandId)
        ? rawBrandId
        : "ALL";
  const parsedStatus = userStatusFilterSchema.safeParse(
    searchParams.get("status"),
  );
  const statusFilter: UserStatusFilter = parsedStatus.success
    ? parsedStatus.data
    : "ALL";
  const parsedRole = userRoleFilterSchema.safeParse(searchParams.get("role"));
  const roleFilter: UserRoleFilter = parsedRole.success ? parsedRole.data : "ALL";
  const [search, setSearch] = useState("");
  const normalizedSearch = normalizeSearchText(search);

  const updateFilterParams = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "" || value === "ALL") {
          params.delete(key);
        } else {
          params.set(key, value);
        }
      }
      const query = params.toString();
      router.replace(query === "" ? pathname : `${pathname}?${query}`, {
        scroll: false,
      });
    },
    [pathname, router, searchParams],
  );

  const clearFilters = useCallback(() => {
    setSearch("");
    updateFilterParams({ brandId: null, status: null, role: null });
  }, [updateFilterParams]);

  const hasActiveFilters =
    brandFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    roleFilter !== "ALL" ||
    search.trim() !== "";

  // Conteos por marca (y globales) sobre la lista completa, sin filtrar.
  const countsByBrandId = new Map<
    string,
    { active: number; inactive: number; total: number }
  >();
  const globalCounts = { active: 0, inactive: 0, total: 0 };
  for (const user of users) {
    if (user.brandId === null) {
      globalCounts.total += 1;
      if (user.isActive) globalCounts.active += 1;
      else globalCounts.inactive += 1;
    } else {
      const counts = countsByBrandId.get(user.brandId) ?? {
        active: 0,
        inactive: 0,
        total: 0,
      };
      counts.total += 1;
      if (user.isActive) counts.active += 1;
      else counts.inactive += 1;
      countsByBrandId.set(user.brandId, counts);
    }
  }

  const selectedBrand =
    brandFilter === "ALL" || brandFilter === "GLOBAL"
      ? undefined
      : brands.find((brand) => brand.id === brandFilter);
  const selectedCounts =
    brandFilter === "GLOBAL"
      ? globalCounts
      : selectedBrand !== undefined
        ? (countsByBrandId.get(selectedBrand.id) ?? {
            active: 0,
            inactive: 0,
            total: 0,
          })
        : null;
  const selectedLabel =
    brandFilter === "GLOBAL"
      ? "Global (sin marca)"
      : (selectedBrand?.name ?? null);
  const defaultBrandIdForCreate = selectedBrand?.id;

  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const [deactivating, setDeactivating] = useState<ManagedUser | null>(null);
  const [reactivating, setReactivating] = useState<ManagedUser | null>(null);
  const [auditing, setAuditing] = useState<ManagedUser | null>(null);

  const closeCreate = useCallback(() => setShowCreate(false), []);
  const closeEdit = useCallback(() => setEditing(null), []);
  const closeDeactivate = useCallback(() => setDeactivating(null), []);
  const closeReactivate = useCallback(() => setReactivating(null), []);
  const closeAudit = useCallback(() => setAuditing(null), []);

  const filteredUsers = users.filter((user) => {
    const matchesBrand =
      brandFilter === "ALL" ||
      (brandFilter === "GLOBAL"
        ? user.brandId === null
        : user.brandId === brandFilter);
    const matchesRole = roleFilter === "ALL" || user.role === roleFilter;
    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "ACTIVE" ? user.isActive : !user.isActive);
    const matchesSearch =
      normalizedSearch === "" ||
      normalizeSearchText(`${user.name} ${user.email}`).includes(
        normalizedSearch,
      );
    return matchesBrand && matchesRole && matchesStatus && matchesSearch;
  });

  const handleCreate = async (data: UserFormValues) => {
    await createUser({
      name: data.name,
      email: data.email,
      password: data.password,
      role: data.role,
      ...(data.brandId === "" ? {} : { brandId: data.brandId }),
    });
    setShowCreate(false);
    invalidateUsers();
  };

  const handleEdit = async (values: UserFormValues) => {
    if (editing === null) return;
    const { user: updated } = await updateUser(editing.id, {
      name: values.name,
      role: values.role,
      ...(values.brandId === '' ? {} : { brandId: values.brandId }),
      password: values.password,
    });
    if (editing.id === currentUserId) {
      saveSessionUser({
        id: updated.id,
        email: updated.email,
        name: updated.name,
        role: updated.role,
        brandId: updated.brandId,
      });
    }
    setEditing(null);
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
          defaultBrandId={defaultBrandIdForCreate}
          submitLabel="Crear usuario"
          onSubmit={handleCreate}
          onCancel={closeCreate}
        />
      </Modal>

      <Modal title="Editar usuario" open={editing !== null} onClose={closeEdit}>
        {editing !== null && (
          <UserForm
            brands={brands}
            mode="edit"
            initial={{
              name: editing.name,
              email: editing.email,
              role: editing.role,
              brandId: editing.brandId,
            }}
            isSelf={editing.id === currentUserId}
            submitLabel="Guardar cambios"
            onSubmit={handleEdit}
            onCancel={closeEdit}
          />
        )}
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

      {users.length > 0 && (
        <>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filtrar por marca"
                value={brandFilter}
                onChange={(event) =>
                  updateFilterParams({ brandId: event.target.value })
                }
                className="h-9 rounded-[10px] border border-[#ecedec] dark:border-[#2d374e] bg-white dark:bg-[#2c364d] px-3 text-xs font-medium text-gray-700 dark:text-gray-200 focus:outline-none focus:border-[#2d79f3]"
              >
                <option value="ALL">Todas las marcas</option>
                <option value="GLOBAL">
                  Global (sin marca) ({globalCounts.total})
                </option>
                {brands.map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name} ({countsByBrandId.get(brand.id)?.total ?? 0})
                  </option>
                ))}
              </select>
              <select
                aria-label="Filtrar por rol"
                value={roleFilter}
                onChange={(event) =>
                  updateFilterParams({ role: event.target.value })
                }
                className="h-9 rounded-[10px] border border-[#ecedec] dark:border-[#2d374e] bg-white dark:bg-[#2c364d] px-3 text-xs font-medium text-gray-700 dark:text-gray-200 focus:outline-none focus:border-[#2d79f3]"
              >
                <option value="ALL">Todos los roles</option>
                <option value="ADMIN">Administradores</option>
                <option value="MARKETING">Marketing</option>
              </select>
              <select
                aria-label="Filtrar por estado"
                value={statusFilter}
                onChange={(event) =>
                  updateFilterParams({ status: event.target.value })
                }
                className="h-9 rounded-[10px] border border-[#ecedec] dark:border-[#2d374e] bg-white dark:bg-[#2c364d] px-3 text-xs font-medium text-gray-700 dark:text-gray-200 focus:outline-none focus:border-[#2d79f3]"
              >
                <option value="ALL">Todos los estados</option>
                <option value="ACTIVE">Activos</option>
                <option value="INACTIVE">Inactivos</option>
              </select>
              <input
                type="search"
                aria-label="Buscar por nombre o correo"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar por nombre o correo…"
                className="h-9 w-full min-w-[180px] sm:w-[220px] rounded-[10px] border border-[#ecedec] dark:border-[#2d374e] bg-white dark:bg-[#2c364d] px-3 text-xs font-medium text-gray-700 dark:text-gray-200 focus:outline-none focus:border-[#2d79f3] placeholder:text-gray-400 dark:placeholder:text-gray-500"
              />
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="h-9 px-2 text-xs font-medium text-[#2070d6] hover:underline cursor-pointer dark:text-[#4294f8]"
                >
                  Limpiar filtros
                </button>
              )}
            </div>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {filteredUsers.length} de {users.length} usuarios
            </span>
          </div>
          {selectedCounts !== null && selectedLabel !== null && (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {selectedLabel}: {selectedCounts.active} activos ·{" "}
              {selectedCounts.inactive} inactivos · {selectedCounts.total} en
              total
            </p>
          )}
        </>
      )}

      {filteredUsers.length === 0 ? (
        <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-8 shadow-xs text-center">
          {users.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Sin usuarios todavía. Crea la primera cuenta para el equipo.
            </p>
          ) : selectedBrand !== undefined &&
            selectedCounts !== null &&
            selectedCounts.total === 0 ? (
            <>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                “{selectedBrand.name}” aún no tiene usuarios asignados.
              </p>
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="mt-3 bg-[#151717] text-white text-sm font-medium rounded-[10px] px-5 h-[40px] cursor-pointer hover:bg-[#252727] dark:bg-white dark:text-[#151717] dark:hover:bg-gray-200 transition-colors duration-200"
              >
                Crear usuario en esta marca
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                No hay usuarios que coincidan con los filtros.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-3 text-sm font-medium text-[#2070d6] hover:underline cursor-pointer dark:text-[#4294f8]"
                >
                  Limpiar filtros
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] shadow-xs overflow-visible">
          <div className="hidden lg:grid grid-cols-[1.5fr_1.8fr_0.9fr_1.1fr_auto] gap-4 px-6 py-3 text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-[#2d374e]">
            <span>Usuario</span>
            <span>Correo</span>
            <span>Rol</span>
            <span>Estado</span>
            <span className="text-right">Acciones</span>
          </div>

          {filteredUsers.map((user) => (
            <UserRow
              key={user.id}
              user={user}
              brandName={
                user.brandId === null
                  ? "Global"
                  : (brandNameById.get(user.brandId) ?? "Marca no disponible")
              }
              isCurrent={user.id === currentUserId}
              onEdit={() => setEditing(user)}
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
  readonly onEdit: () => void;
  readonly onDeactivate: () => void;
  readonly onReactivate: () => void;
  readonly onAudit: () => void;
}

function UserRow({
  user,
  brandName,
  isCurrent,
  onEdit,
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
          <span className="self-start max-w-full truncate text-[10px] font-semibold bg-gray-100 text-gray-600 dark:bg-slate-700/60 dark:text-gray-300 px-2 py-0.5 rounded-full">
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

      <div className="flex items-center justify-start lg:justify-end">
        <UserActionsMenu
          isSelf={isCurrent}
          isActive={user.isActive}
          onEdit={onEdit}
          onAudit={onAudit}
          onDeactivate={onDeactivate}
          onReactivate={onReactivate}
        />
      </div>
    </div>
  );
}

function UserActionsMenu({
  isSelf,
  isActive,
  onEdit,
  onAudit,
  onDeactivate,
  onReactivate,
}: {
  readonly isSelf: boolean;
  readonly isActive: boolean;
  readonly onEdit: () => void;
  readonly onAudit: () => void;
  readonly onDeactivate: () => void;
  readonly onReactivate: () => void;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        menuRef.current !== null &&
        !menuRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={menuRef} className="relative inline-block text-left">
      <button
        type="button"
        aria-label="Acciones del usuario"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-[#2d374e] dark:hover:text-white transition-colors cursor-pointer"
      >
        <svg
          viewBox="0 0 24 24"
          className="w-5 h-5"
          fill="currentColor"
          aria-hidden="true"
        >
          <circle cx="12" cy="5" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="12" cy="19" r="1.8" />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-1 w-44 rounded-xl border border-gray-100 dark:border-[#2d374e] bg-white dark:bg-[#232a3e] py-1.5 shadow-lg"
        >
          <MenuItem
            onClick={() => {
              setOpen(false);
              onEdit();
            }}
          >
            Editar
          </MenuItem>
          <MenuItem
            onClick={() => {
              setOpen(false);
              onAudit();
            }}
          >
            Historial
          </MenuItem>
          {isActive ? (
            <MenuItem
              danger
              disabled={isSelf}
              title={
                isSelf
                  ? "No puedes desactivar tu propia cuenta"
                  : "Desactivar cuenta"
              }
              onClick={() => {
                setOpen(false);
                onDeactivate();
              }}
            >
              Desactivar
            </MenuItem>
          ) : (
            <MenuItem
              onClick={() => {
                setOpen(false);
                onReactivate();
              }}
            >
              Reactivar
            </MenuItem>
          )}
        </div>
      )}
    </div>
  );
}

function MenuItem({
  children,
  onClick,
  danger = false,
  disabled = false,
  title,
}: {
  readonly children: React.ReactNode;
  readonly onClick: () => void;
  readonly danger?: boolean;
  readonly disabled?: boolean;
  readonly title?: string;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`w-full text-left px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
        danger
          ? "text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
          : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#2d374e]"
      }`}
    >
      {children}
    </button>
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

/** Minúsculas sin acentos, para buscar nombres/correos en español. */
function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("es");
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
