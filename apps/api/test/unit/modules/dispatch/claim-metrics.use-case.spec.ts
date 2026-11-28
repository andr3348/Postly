import { Logger } from '@nestjs/common';
import { MissingConnectedAccountError } from '../../../../src/shared/errors.js';
import {
  ClaimMetricsUseCase,
  METRICS_LOOKBACK_DAYS,
  METRICS_REFRESH_HOURS,
} from '../../../../src/modules/dispatch/application/claim-metrics.use-case.js';
import type { TargetPlatform } from '../../../../src/modules/publications/domain/target.entity.js';
import {
  BASE_CREDENTIALS,
  BASE_TARGET,
  stubDispatchCredentials,
  stubPublicationMetricsRepository,
} from './test-stubs.js';

const NOW = new Date('2026-03-01T12:00:00.000Z');

function dueTarget(overrides: {
  id: string;
  platform: 'FACEBOOK' | 'INSTAGRAM';
}) {
  return {
    target: {
      ...BASE_TARGET,
      id: overrides.id,
      platform: overrides.platform,
      status: 'SUCCESS' as const,
      externalPostId: `${overrides.platform.toLowerCase()}-post`,
      publishedAt: new Date('2026-02-01T00:00:00.000Z'),
    },
    brandId: 'brand-1',
    lastCapturedAt: null,
  };
}

describe('ClaimMetricsUseCase', () => {
  it('computes the refresh/lookback windows and groups credentials per platform', async () => {
    const facebook = dueTarget({ id: 'target-fb', platform: 'FACEBOOK' });
    const instagram = dueTarget({ id: 'target-ig', platform: 'INSTAGRAM' });
    const findDueTargets = vi.fn(async () => [facebook, instagram]);
    const getForDispatch = vi.fn(async (_brandId: string, platforms: TargetPlatform[]) => [
      {
        ...BASE_CREDENTIALS,
        platform: platforms[0],
        externalAccountId: `${platforms[0]}-account`,
      },
    ]);
    const useCase = new ClaimMetricsUseCase(
      stubPublicationMetricsRepository({ findDueTargets }),
      stubDispatchCredentials({ getForDispatch }),
    );

    const result = await useCase.execute({ now: NOW, limit: 25 });

    expect(findDueTargets).toHaveBeenCalledWith({
      capturedBefore: new Date(NOW.getTime() - METRICS_REFRESH_HOURS * 60 * 60_000),
      publishedAfter: new Date(NOW.getTime() - METRICS_LOOKBACK_DAYS * 24 * 60 * 60_000),
      limit: 25,
    });
    expect(getForDispatch).toHaveBeenCalledTimes(2);
    expect(getForDispatch).toHaveBeenNthCalledWith(1, 'brand-1', ['FACEBOOK']);
    expect(getForDispatch).toHaveBeenNthCalledWith(2, 'brand-1', ['INSTAGRAM']);
    expect(result.targets).toHaveLength(2);
    expect(result.targets[0]).toMatchObject({
      target: { id: 'target-fb', platform: 'FACEBOOK' },
      credentials: { platform: 'FACEBOOK', accessToken: 'decrypted-access' },
      lastCapturedAt: null,
    });
  });

  it('skips only the platform without connected credentials', async () => {
    const facebook = dueTarget({ id: 'target-fb', platform: 'FACEBOOK' });
    const instagram = dueTarget({ id: 'target-ig', platform: 'INSTAGRAM' });
    const getForDispatch = vi.fn(async (_brandId: string, platforms: TargetPlatform[]) => {
      if (platforms[0] === 'FACEBOOK') {
        throw new MissingConnectedAccountError('brand-1', ['FACEBOOK']);
      }
      return [{ ...BASE_CREDENTIALS, platform: 'INSTAGRAM' as const, externalAccountId: 'ig-account' }];
    });
    const useCase = new ClaimMetricsUseCase(
      stubPublicationMetricsRepository({
        findDueTargets: async () => [facebook, instagram],
      }),
      stubDispatchCredentials({ getForDispatch }),
    );

    const result = await useCase.execute({ now: NOW });

    expect(result.targets).toHaveLength(1);
    expect(result.targets[0]?.target.platform).toBe('INSTAGRAM');
  });

  it('warns when the Instagram token lacks instagram_manage_insights', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    const instagram = dueTarget({ id: 'target-ig', platform: 'INSTAGRAM' });
    const useCase = new ClaimMetricsUseCase(
      stubPublicationMetricsRepository({
        findDueTargets: async () => [instagram],
      }),
      stubDispatchCredentials({
        getForDispatch: async () => [
          {
            ...BASE_CREDENTIALS,
            platform: 'INSTAGRAM' as const,
            externalAccountId: 'ig-account',
            scope: 'instagram_basic,instagram_content_publish',
          },
        ],
      }),
    );

    try {
      await useCase.execute({ now: NOW });

      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('instagram_manage_insights'),
      );
    } finally {
      warn.mockRestore();
    }
  });
});
