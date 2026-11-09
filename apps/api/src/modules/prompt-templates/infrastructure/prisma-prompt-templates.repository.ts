import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service.js';
import type { PromptTemplate } from '../domain/prompt-template.entity.js';
import type {
  CreatePromptTemplateData,
  PromptTemplatesRepository,
  UpdatePromptTemplateData,
} from '../domain/ports/prompt-templates.repository.js';

interface PromptTemplateRow {
  readonly id: string;
  readonly brandId: string;
  readonly name: string;
  readonly category: string;
  readonly description: string | null;
  readonly textPrompt: string;
  readonly mediaPrompt: string;
  readonly defaultPlatform: PromptTemplate['defaultPlatform'];
  readonly defaultFormat: PromptTemplate['defaultFormat'];
  readonly defaultMediaType: PromptTemplate['defaultMediaType'];
  readonly isActive: boolean;
  readonly sortOrder: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

@Injectable()
export class PrismaPromptTemplatesRepository implements PromptTemplatesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<PromptTemplate | null> {
    const row = await this.prisma.client.promptTemplate.findUnique({
      where: { id },
    });
    return row === null ? null : toDomainPromptTemplate(row);
  }

  async findByIdForBrand(
    id: string,
    brandId: string,
  ): Promise<PromptTemplate | null> {
    const row = await this.prisma.client.promptTemplate.findFirst({
      where: { id, brandId },
    });
    return row === null ? null : toDomainPromptTemplate(row);
  }

  async findManyByBrand(brandId: string): Promise<PromptTemplate[]> {
    const rows = await this.prisma.client.promptTemplate.findMany({
      where: { brandId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(toDomainPromptTemplate);
  }

  countByBrand(brandId: string): Promise<number> {
    return this.prisma.client.promptTemplate.count({ where: { brandId } });
  }

  async brandExists(brandId: string): Promise<boolean> {
    const brand = await this.prisma.client.brand.findUnique({
      where: { id: brandId },
      select: { id: true },
    });
    return brand !== null;
  }

  async create(data: CreatePromptTemplateData): Promise<PromptTemplate> {
    const row = await this.prisma.client.promptTemplate.create({
      data: {
        brandId: data.brandId,
        name: data.name,
        category: data.category,
        description: data.description,
        textPrompt: data.textPrompt,
        mediaPrompt: data.mediaPrompt,
        defaultPlatform: data.defaultPlatform,
        defaultFormat: data.defaultFormat,
        defaultMediaType: data.defaultMediaType,
        isActive: data.isActive ?? true,
        sortOrder: data.sortOrder ?? 0,
      },
    });
    return toDomainPromptTemplate(row);
  }

  async update(
    id: string,
    data: UpdatePromptTemplateData,
  ): Promise<PromptTemplate> {
    const row = await this.prisma.client.promptTemplate.update({
      where: { id },
      data: {
        name: data.name,
        category: data.category,
        description: data.description,
        textPrompt: data.textPrompt,
        mediaPrompt: data.mediaPrompt,
        defaultPlatform: data.defaultPlatform,
        defaultFormat: data.defaultFormat,
        defaultMediaType: data.defaultMediaType,
        isActive: data.isActive,
        sortOrder: data.sortOrder,
      },
    });
    return toDomainPromptTemplate(row);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.client.promptTemplate.delete({ where: { id } });
  }
}

function toDomainPromptTemplate(row: PromptTemplateRow): PromptTemplate {
  return {
    id: row.id,
    brandId: row.brandId,
    name: row.name,
    category: row.category,
    description: row.description,
    textPrompt: row.textPrompt,
    mediaPrompt: row.mediaPrompt,
    defaultPlatform: row.defaultPlatform,
    defaultFormat: row.defaultFormat,
    defaultMediaType: row.defaultMediaType,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
