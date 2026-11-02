import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { Argon2PasswordHasher } from '../../src/modules/auth/infrastructure/argon2-password-hasher.js';
import { PrismaService } from '../../src/shared/prisma/prisma.service.js';

export interface SeedUserInput {
  readonly email: string;
  readonly name?: string;
  readonly password?: string;
  readonly role?: 'ADMIN' | 'MARKETING';
  /** `undefined`/`null` = ADMIN bootstrap global. */
  readonly brandId?: string | null;
}

const hasher = new Argon2PasswordHasher();
const DEFAULT_PASSWORD = 'secreto-123';

/**
 * Crea una cuenta directamente en la BD para el setup de los e2e.
 * El alta pública ya no existe: la creación de usuarios es exclusiva del
 * dashboard ADMIN (`POST /users`).
 */
export async function seedUser(app: INestApplication, input: SeedUserInput) {
  const prisma = app.get(PrismaService);
  return prisma.client.user.create({
    data: {
      email: input.email,
      name: input.name ?? 'E2E',
      passwordHash: await hasher.hash(input.password ?? DEFAULT_PASSWORD),
      role: input.role ?? 'MARKETING',
      brandId: input.brandId ?? null,
    },
  });
}

/** Siembra el usuario y deja su sesión iniciada en el agent de supertest. */
export async function seedUserAndLogin(
  agent: ReturnType<typeof request.agent>,
  app: INestApplication,
  input: SeedUserInput,
) {
  const user = await seedUser(app, input);
  await agent
    .post('/api/auth/login')
    .send({
      email: input.email,
      password: input.password ?? DEFAULT_PASSWORD,
    })
    .expect(200);
  return user;
}
