import { z } from 'zod';

/** Edición de cuenta: email inmutable; todos los campos son opcionales. */
export const updateUserSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    role: z.enum(['ADMIN', 'MARKETING']).optional(),
    brandId: z.string().min(1).max(100).optional(),
    password: z.string().min(8).max(128).optional(),
  })
  .refine(
    (value) =>
      value.name !== undefined ||
      value.role !== undefined ||
      value.brandId !== undefined ||
      value.password !== undefined,
    { message: 'Envía al menos un campo para actualizar.' },
  );

export type UpdateUserDto = z.infer<typeof updateUserSchema>;
