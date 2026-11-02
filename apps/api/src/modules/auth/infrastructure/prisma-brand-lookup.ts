import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service.js';
import type { BrandLookup } from '../domain/ports/brand-lookup.port.js';

/** Adaptador Prisma del puerto `BrandLookup` (solo existencia). */
@Injectable()
export class PrismaBrandLookup implements BrandLookup {
  constructor(private readonly prisma: PrismaService) {}

  async exists(id: string): Promise<boolean> {
    const brand = await this.prisma.client.brand.findUnique({
      where: { id },
      select: { id: true },
    });
    return brand !== null;
  }
}
