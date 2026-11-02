import type { PrismaService } from '../../src/shared/prisma/prisma.service.js';

/**
 * Crea una marca directamente en la BD para tests que necesitan una marca
 * como dato de entrada y no están probando el endpoint de creación.
 */
export async function createBrandFixture(
  prisma: PrismaService,
  name: string,
): Promise<string> {
  const brand = await prisma.client.brand.create({
    data: { name, defaultHashtags: [] },
  });
  return brand.id;
}
