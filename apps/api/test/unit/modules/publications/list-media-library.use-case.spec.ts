import { ListMediaLibraryUseCase } from '../../../../src/modules/publications/application/list-media-library.use-case.js';
import type { PublicationMediaPage } from '../../../../src/modules/publications/domain/publication-media.entity.js';
import { stubPublicationsRepository } from './test-stubs.js';

describe('ListMediaLibraryUseCase', () => {
  it('returns the paginated media page from the repository', async () => {
    const page: PublicationMediaPage = {
      items: [
        {
          publicationId: 'pub-1',
          title: 'Imagen fal',
          mediaUrl: 'https://postly.test/media.png',
          mediaType: 'IMAGE',
          modelMedia: 'fal-ai/flux/schnell',
          status: 'DRAFT',
          createdAt: new Date('2026-01-01T00:00:00Z'),
        },
      ],
      page: 2,
      hasMore: true,
    };
    const findMediaLibrary = vi.fn(async () => page);
    const useCase = new ListMediaLibraryUseCase(
      stubPublicationsRepository({ findMediaLibrary }),
    );

    await expect(
      useCase.execute({ brandId: 'brand-1', mediaType: 'IMAGE', page: 2, limit: 1 }),
    ).resolves.toBe(page);
    expect(findMediaLibrary).toHaveBeenCalledWith({
      brandId: 'brand-1',
      mediaType: 'IMAGE',
      page: 2,
      limit: 1,
    });
  });
});
