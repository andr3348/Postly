import { useSyncExternalStore } from 'react';
import { ApiError, apiJson } from '@/lib/api';
import { createUserSchema, type CreateUserInput, type ManagedUser } from './schemas';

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

/**
 * Caché de lectura para `use()` en Suspense. Se invalida tras crear una
 * cuenta para que la lista se vuelva a pedir sin duplicar llamadas.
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
      return new Error('Solo un administrador puede gestionar usuarios');
    }
    if (error.status === 409) {
      return new Error('El correo ya está registrado');
    }
    if (error.status === 400) {
      return new Error('Datos inválidos');
    }
    if (error.message !== '') return error;
    return new Error(fallback);
  }
  return error instanceof Error ? error : new Error(fallback);
}
