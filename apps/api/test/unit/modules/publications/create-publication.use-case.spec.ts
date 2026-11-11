import { BrandNotFoundError } from '../../../../src/shared/errors.js';
import { CreatePublicationUseCase } from '../../../../src/modules/publications/application/create-publication.use-case.js';
import {
  stubBrandsRepository,
  stubPromptTemplatesRepository,
  stubPublicationsRepository,
} from './test-stubs.js';

describe('CreatePublicationUseCase', () => {
  it('creates the publication in DRAFT', async () => {
    const useCase = new CreatePublicationUseCase(
      stubPublicationsRepository(),
      stubBrandsRepository(),
      stubPromptTemplatesRepository(),
    );

    const publication = await useCase.execute({
      brandId: 'brand-1',
      userId: 'user-1',
      title: 'Título nuevo',
      copy: 'copy',
      mediaUrl: 'https://postly.test/m.jpg',
      modelText: 'gemini-3.5-flash-lite',
      modelMedia: 'fal-ai/flux/schnell',
      tokensUsed: 456,
    });

    expect(publication).toMatchObject({
      status: 'DRAFT',
      brandId: 'brand-1',
      title: 'Título nuevo',
      modelText: 'gemini-3.5-flash-lite',
      modelMedia: 'fal-ai/flux/schnell',
      tokensUsed: 456,
    });
  });

  it('omits promptTemplateId when the template is not from the brand', async () => {
    const publications = stubPublicationsRepository();
    const create = vi.spyOn(publications, 'create');
    const useCase = new CreatePublicationUseCase(
      publications,
      stubBrandsRepository(),
      stubPromptTemplatesRepository({
        findByIdForBrand: async () => null,
      }),
    );

    await useCase.execute({
      brandId: 'brand-1',
      userId: 'user-1',
      copy: 'copy',
      mediaUrl: 'https://postly.test/m.jpg',
      promptTemplateId: 'template-from-another-brand',
    });

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ promptTemplateId: undefined }),
    );
  });

  it('throws BrandNotFoundError for an unknown brand', async () => {
    const useCase = new CreatePublicationUseCase(
      stubPublicationsRepository(),
      stubBrandsRepository({ findById: async () => null }),
      stubPromptTemplatesRepository(),
    );

    await expect(
      useCase.execute({
        brandId: 'missing',
        userId: 'user-1',
        copy: 'copy',
        mediaUrl: 'https://postly.test/m.jpg',
      }),
    ).rejects.toBeInstanceOf(BrandNotFoundError);
  });
});
