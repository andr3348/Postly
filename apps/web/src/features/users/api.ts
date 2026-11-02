import { useSyncExternalStore } from 'react';
import { ApiError, apiJson } from '@/lib/api';
import {
  createUserSchema,
  updateUserSchema,
  type CreateUserInput,
  type ManagedUser,
  type UpdateUserInput,
  type UserAuditEvent,
} from './schemas';

/**
 * Capa API de la gestión de usuarios (solo ADMIN). Los componentes nunca
 * hacen `fetch` crudo ni conocen la ruta HTTP.
 */
export async function listUsers(): Promise<{ users: ManagedUser[] }> {
  try {
    return await apiJson<{ users: ManagedUser[] }>('/users');
  } catch (error) {
    throw toSpanish(error, 'No se pudieron cargar los usuarios');
  }
}

export async function createUser(input: CreateUserInput): Promise<{ user: ManagedUser }> {
  try {
    return await apiJson<{ user: ManagedUser }>('/users', {
      method: 'POST',
      data: createUserSchema.parse(input),
    });
  } catch (error) {
    throw toSpanish(error, 'No se pudo crear el usuario');
  }
}

export async function updateUser(
  userId: string,
  input: UpdateUserInput,
): Promise<{ user: ManagedUser }> {
  try {
    const data = updateUserSchema.parse(input);
    return await apiJson<{ user: ManagedUser }>(
      `/users/${encodeURIComponent(userId)}`,
      {
        method: 'PATCH',
        data: {
          name: data.name,
          role: data.role,
          brandId: data.brandId,
          ...(data.password === '' ? {} : { password: data.password }),
        },
      },
    );
  } catch (error) {
    throw toSpanish(error, 'No se pudo actualizar el usuario');
  }
}

export async function deactivateUser(
  userId: string,
  reason: string | null,
): Promise<{ user: ManagedUser }> {
  try {
    return await apiJson<{ user: ManagedUser }>(
      `/users/${encodeURIComponent(userId)}/deactivate`,
      {
        method: 'POST',
        data: reason === null || reason.trim() === '' ? {} : { reason: reason.trim() },
      },
    );
  } catch (error) {
    throw toSpanish(error, 'No se pudo desactivar el usuario');
  }
}

export async function reactivateUser(userId: string): Promise<{ user: ManagedUser }> {
  try {
    return await apiJson<{ user: ManagedUser }>(
      `/users/${encodeURIComponent(userId)}/reactivate`,
      { method: 'POST' },
    );
  } catch (error) {
    throw toSpanish(error, 'No se pudo reactivar el usuario');
  }
}

export async function listUserAudit(userId: string): Promise<{ events: UserAuditEvent[] }> {
  try {
    return await apiJson<{ events: UserAuditEvent[] }>(
      `/users/${encodeURIComponent(userId)}/audit`,
    );
  } catch (error) {
    throw toSpanish(error, 'No se pudo cargar el historial');
  }
}

/**
 * Caché de lectura para `use()` en Suspense. Se invalida tras crear,
 * desactivar o reactivar una cuenta.
 */
let cache: Promise<{ users: ManagedUser[] }> | null = null;
let usersVersion = 0;
const listeners = new Set<() => void>();

export function getUsersCached(): Promise<{ users: ManagedUser[] }> {
  cache ??= listUsers();
  return cache;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getVersion(): number {
  return usersVersion;
}

export function useUsersVersion(): number {
  return useSyncExternalStore(subscribe, getVersion, getVersion);
}

export function invalidateUsers(): void {
  cache = null;
  usersVersion += 1;
  for (const listener of listeners) listener();
}

function toSpanish(error: unknown, fallback: string): Error {
  if (error instanceof ApiError) {
    if (error.status === 403) {
      // El backend distingue auto-desactivación y último ADMIN: conservar su
      // mensaje es más útil que un genérico.
      return new Error(
        error.message !== ''
          ? error.message
          : 'Solo un administrador puede gestionar usuarios',
      );
    }
    if (error.status === 409) {
      return new Error('El correo ya está registrado');
    }
    if (error.status === 400) {
      return new Error('Datos inválidos');
    }
    if (error.status === 404) {
      return new Error('Usuario no encontrado');
    }
    if (error.message !== '') return error;
    return new Error(fallback);
  }
  return error instanceof Error ? error : new Error(fallback);
}
