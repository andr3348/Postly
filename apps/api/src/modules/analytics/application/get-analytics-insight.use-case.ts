import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  AiGenerationRejectedError,
  AnalyticsInsightUnavailableError,
  BrandNotFoundError,
} from '../../../shared/errors.js';
import type { Brand } from '../../brand/domain/brand.entity.js';
import {
  BRANDS_REPOSITORY,
  type BrandsRepository,
} from '../../brand/domain/ports/brands.repository.js';
import {
  LLM_TEXT_GENERATOR,
  type LlmTextGenerator,
  type LlmTextGeneratorResult,
} from '../../generation/domain/ports/llm-text-generator.port.js';
import {
  ANALYTICS_INSIGHT_REPOSITORY,
  type AnalyticsInsightRepository,
} from '../domain/ports/analytics-insight.repository.js';
import type {
  AnalyticsInsightContent,
  AnalyticsInsightResult,
  StoredAnalyticsInsight,
} from '../domain/analytics-insight.entity.js';
import type { AnalyticsSummary } from '../domain/analytics-summary.entity.js';
import {
  ANALYTICS_INSIGHT_PROMPT_VERSION,
  buildAnalyticsInsightPrompt,
} from './build-analytics-insight-prompt.js';
import { GetAnalyticsSummaryUseCase } from './get-analytics-summary.use-case.js';
import { parseAnalyticsInsight } from './parse-analytics-insight.js';

/** An unchanged insight is kept for up to a day; then it refreshes. */
export const INSIGHT_TTL_MS = 24 * 60 * 60_000;

/**
 * Data only changes when `Collect Metrics` runs (every 6h). Even if the hash
 * changes, we do not regenerate more often to avoid burst quota spend.
 */
export const INSIGHT_MIN_REFRESH_MS = 6 * 60 * 60_000;

/** The manual button cannot burn quota with repeated clicks. */
export const INSIGHT_FORCE_COOLDOWN_MS = 10 * 60_000;

export interface GetAnalyticsInsightInput {
  readonly brandId: string;
  readonly refresh?: boolean;
  /** Inyectable en tests; por defecto, ahora. */
  readonly now?: Date;
}

/**
 * Analytics summary interpretation with Gemini.
 *
 * Refresh policy (deliberately NOT per visit):
 * - persistent cache per brand + snapshot hash (brand + summary);
 * - same hash and under 24h -> cache is returned without calling Gemini;
 * - new data but cache under 6h -> returned marked `stale`;
 * - `refresh: true` forces regeneration except within the 10 min cooldown.
 *
 * Generation is lazy: it only runs when the view is opened.
 */
@Injectable()
export class GetAnalyticsInsightUseCase {
  private readonly inFlight = new Map<string, Promise<AnalyticsInsightResult>>();

  constructor(
    @Inject(BRANDS_REPOSITORY) private readonly brands: BrandsRepository,
    @Inject(ANALYTICS_INSIGHT_REPOSITORY)
    private readonly insights: AnalyticsInsightRepository,
    @Inject(LLM_TEXT_GENERATOR) private readonly generator: LlmTextGenerator,
    private readonly summary: GetAnalyticsSummaryUseCase,
  ) {}

  execute(input: GetAnalyticsInsightInput): Promise<AnalyticsInsightResult> {
    // Single-flight per brand: two tabs with a cold cache share the same
    // Gemini call on this instance.
    const key = `${input.brandId}:${input.refresh === true ? 'refresh' : 'auto'}`;
    const running = this.inFlight.get(key);
    if (running !== undefined) {
      return running;
    }
    const promise = this.run(input).finally(() => {
      this.inFlight.delete(key);
    });
    this.inFlight.set(key, promise);
    return promise;
  }

  private async run(input: GetAnalyticsInsightInput): Promise<AnalyticsInsightResult> {
    const brand = await this.brands.findById(input.brandId);
    if (brand === null) {
      throw new BrandNotFoundError(input.brandId);
    }

    const summary = await this.summary.execute({ brandId: brand.id });
    if (summary.byPlatform.length === 0) {
      // Without metrics there is nothing to interpret: skip a Gemini call.
      throw new AnalyticsInsightUnavailableError();
    }

    const now = input.now ?? new Date();
    const dataHash = fingerprint(brand, summary);
    const cached = await this.insights.findByBrand(brand.id);

    if (cached !== null) {
      const age = Math.max(0, now.getTime() - cached.generatedAt.getTime());
      const dataChanged = cached.dataHash !== dataHash;
      const expired = age >= INSIGHT_TTL_MS;
      const fresh = !dataChanged && !expired;
      const cooldown =
        input.refresh === true ? INSIGHT_FORCE_COOLDOWN_MS : INSIGHT_MIN_REFRESH_MS;

      if (fresh && input.refresh !== true) {
        return toResult(cached, true, false);
      }
      if (age < cooldown) {
        return toResult(cached, true, dataChanged || expired);
      }
    }

    const prompts = buildAnalyticsInsightPrompt(brand, summary);
    let generated: LlmTextGeneratorResult;
    let content: AnalyticsInsightContent;
    try {
      generated = await this.generator.generate({
        brandId: brand.id,
        systemPrompt: prompts.systemPrompt,
        userPrompt: prompts.userPrompt,
        mode: 'INSIGHTS',
        validate: (result) =>
          parseAnalyticsInsight(result.text, result.model, result.provider),
      });
      content = parseAnalyticsInsight(
        generated.text,
        generated.model,
        generated.provider,
      );
    } catch (error) {
      // Analytics has no user prompt: a refusal here means the model rejected
      // the brand context, so keeping the previous insight is safer than
      // failing the dashboard. Without a cache the refusal still surfaces.
      if (cached !== null && error instanceof AiGenerationRejectedError) {
        return toResult(cached, true, true);
      }
      throw error;
    }
    const stored = await this.insights.save({
      brandId: brand.id,
      content,
      dataHash,
      model: generated.model,
      tokensUsed: generated.tokensUsed,
      generatedAt: now,
    });

    return toResult(stored, false, false);
  }
}

/**
 * Canonical snapshot fingerprint: includes the prompt version and the brand
 * context. Switching the Gemini model does not invalidate the cache; changing
 * the data or the prompt does.
 */
function fingerprint(brand: Brand, summary: AnalyticsSummary): string {
  const snapshot = {
    promptVersion: ANALYTICS_INSIGHT_PROMPT_VERSION,
    brand: {
      id: brand.id,
      name: brand.name,
      aiTone: brand.aiTone,
      aiBrandVoice: brand.aiBrandVoice,
      aiTargetAudience: brand.aiTargetAudience,
    },
    summary: {
      totalPublications: summary.totalPublications,
      byStatus: Object.fromEntries(
        Object.entries(summary.byStatus).sort(([left], [right]) =>
          left.localeCompare(right),
        ),
      ),
      totalImpressions: summary.totalImpressions,
      totalInteractions: summary.totalInteractions,
      engagementRate: summary.engagementRate,
      byPlatform: [...summary.byPlatform]
        .sort((left, right) => left.platform.localeCompare(right.platform))
        .map((entry) => ({
          platform: entry.platform,
          targets: entry.targets,
          impressions: entry.impressions,
          interactions: entry.interactions,
          engagementRate: entry.engagementRate,
        })),
    },
  };

  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function toResult(
  stored: StoredAnalyticsInsight,
  cached: boolean,
  stale: boolean,
): AnalyticsInsightResult {
  return {
    insight: {
      headline: stored.headline,
      summary: stored.summary,
      recommendations: [...stored.recommendations],
    },
    model: stored.model,
    generatedAt: stored.generatedAt,
    cached,
    stale,
  };
}
