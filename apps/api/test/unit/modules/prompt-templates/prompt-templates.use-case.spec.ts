import { CreatePromptTemplateUseCase } from '../../../../src/modules/prompt-templates/application/create-prompt-template.use-case.js';
import { ListPromptTemplatesUseCase } from '../../../../src/modules/prompt-templates/application/list-prompt-templates.use-case.js';
import { SeedDefaultPromptTemplatesUseCase } from '../../../../src/modules/prompt-templates/application/seed-default-prompt-templates.use-case.js';
import { UpdatePromptTemplateUseCase } from '../../../../src/modules/prompt-templates/application/update-prompt-template.use-case.js';
import { DEFAULT_PROMPT_TEMPLATES } from '../../../../src/modules/prompt-templates/domain/default-prompt-templates.js';
import type { PromptTemplate } from '../../../../src/modules/prompt-templates/domain/prompt-template.entity.js';
import type { PromptTemplatesRepository } from '../../../../src/modules/prompt-templates/domain/ports/prompt-templates.repository.js';
import {
  BrandNotFoundError,
  PromptTemplateNotFoundError,
} from '../../../../src/shared/errors.js';

const BASE: PromptTemplate = {
  id: 'template-1',
  brandId: 'brand-1',
  name: 'Lanzamiento',
  category: 'Lanzamiento',
  description: null,
  textPrompt: 'Texto',
  mediaPrompt: 'Media',
  defaultPlatform: null,
  defaultFormat: 'FEED',
  defaultMediaType: 'IMAGE',
  isActive: true,
  sortOrder: 0,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

function stubRepository(
  overrides: Partial<PromptTemplatesRepository> = {},
): PromptTemplatesRepository {
  return {
    findById: async () => BASE,
    findByIdForBrand: async () => BASE,
    findManyByBrand: async () => [BASE],
    countByBrand: async () => 1,
    brandExists: async () => true,
    create: async (data) => ({ ...BASE, ...data }),
    update: async (id, data) => ({ ...BASE, id, ...data }),
    delete: async () => {},
    ...overrides,
  };
}

describe('CreatePromptTemplateUseCase', () => {
  it('falla si la marca no existe', async () => {
    const useCase = new CreatePromptTemplateUseCase(
      stubRepository({ brandExists: async () => false }),
    );

    await expect(
      useCase.execute({
        brandId: 'missing',
        name: 'X',
        category: 'X',
        textPrompt: 'Texto',
        mediaPrompt: 'Media',
      }),
    ).rejects.toBeInstanceOf(BrandNotFoundError);
  });
});

describe('ListPromptTemplatesUseCase', () => {
  it('falla si la marca no existe', async () => {
    const useCase = new ListPromptTemplatesUseCase(
      stubRepository({ brandExists: async () => false }),
    );

    await expect(useCase.execute('missing')).rejects.toBeInstanceOf(
      BrandNotFoundError,
    );
  });
});

describe('SeedDefaultPromptTemplatesUseCase', () => {
  it('crea todas las plantillas base cuando la marca está vacía', async () => {
    const create = vi.fn(async (data) => ({ ...BASE, ...data }));
    const useCase = new SeedDefaultPromptTemplatesUseCase(
      stubRepository({ findManyByBrand: async () => [], create }),
    );

    const created = await useCase.execute('brand-1');

    expect(created).toHaveLength(DEFAULT_PROMPT_TEMPLATES.length);
    expect(create).toHaveBeenCalledTimes(DEFAULT_PROMPT_TEMPLATES.length);
    expect(create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ brandId: 'brand-1', sortOrder: 0 }),
    );
  });

  it('completa solo las plantillas que faltan, sin duplicar las existentes', async () => {
    const create = vi.fn(async (data) => ({ ...BASE, ...data }));
    const existing = DEFAULT_PROMPT_TEMPLATES.slice(0, 2).map((template) => ({
      ...BASE,
      name: template.name,
    }));
    const useCase = new SeedDefaultPromptTemplatesUseCase(
      stubRepository({ findManyByBrand: async () => existing, create }),
    );

    const created = await useCase.execute('brand-1');

    expect(created).toHaveLength(DEFAULT_PROMPT_TEMPLATES.length - 2);
    expect(create).toHaveBeenCalledTimes(DEFAULT_PROMPT_TEMPLATES.length - 2);
    expect(create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ brandId: 'brand-1', sortOrder: 2 }),
    );
  });
});

describe('UpdatePromptTemplateUseCase', () => {
  it('falla si la plantilla no existe', async () => {
    const useCase = new UpdatePromptTemplateUseCase(
      stubRepository({ findById: async () => null }),
    );

    await expect(
      useCase.execute({ id: 'missing', name: 'Nueva' }),
    ).rejects.toBeInstanceOf(PromptTemplateNotFoundError);
  });
});
