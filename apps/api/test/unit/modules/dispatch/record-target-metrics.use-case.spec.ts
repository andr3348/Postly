import {
  PublicationTargetNotFoundError,
  TargetNotPublishedError,
} from '../../../../src/shared/errors.js';
import { RecordTargetMetricsUseCase } from '../../../../src/modules/dispatch/application/record-target-metrics.use-case.js';
import {
  BASE_TARGET,
  stubPublicationMetricsRepository,
  stubPublicationTargetsRepository,
} from './test-stubs.js';

const PUBLISHED_TARGET = {
  ...BASE_TARGET,
  platform: 'FACEBOOK' as const,
  status: 'SUCCESS' as const,
  externalPostId: 'page-1_post-1',
  publishedAt: new Date('2026-02-01T00:00:00.000Z'),
};

describe('RecordTargetMetricsUseCase', () => {
  it('records the snapshot for a published target', async () => {
    const useCase = new RecordTargetMetricsUseCase(
      stubPublicationTargetsRepository({ findById: async () => PUBLISHED_TARGET }),
      stubPublicationMetricsRepository(),
    );

    const metric = await useCase.execute({
      targetId: PUBLISHED_TARGET.id,
      snapshot: { impressions: 1500, likes: 42, comments: 3, shares: 2, clicks: 7 },
    });

    expect(metric).toMatchObject({
      publicationTargetId: PUBLISHED_TARGET.id,
      impressions: 1500,
      likes: 42,
      comments: 3,
      shares: 2,
      clicks: 7,
    });
  });

  it('rejects an unknown target', async () => {
    const useCase = new RecordTargetMetricsUseCase(
      stubPublicationTargetsRepository(),
      stubPublicationMetricsRepository(),
    );

    await expect(
      useCase.execute({ targetId: 'missing', snapshot: { impressions: 1 } }),
    ).rejects.toBeInstanceOf(PublicationTargetNotFoundError);
  });

  it('rejects metrics for a target that is not published', async () => {
    const useCase = new RecordTargetMetricsUseCase(
      stubPublicationTargetsRepository({
        findById: async () => ({ ...BASE_TARGET, status: 'FAILED' }),
      }),
      stubPublicationMetricsRepository(),
    );

    await expect(
      useCase.execute({ targetId: BASE_TARGET.id, snapshot: { impressions: 1 } }),
    ).rejects.toBeInstanceOf(TargetNotPublishedError);
  });
});
