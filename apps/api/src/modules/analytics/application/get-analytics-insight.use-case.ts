import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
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
} from '../../generation/domain/ports/llm-text-generator.port.js';
import {
  ANALYTICS_INSIGHT_REPOSITORY,
  type AnalyticsInsightRepository,
} from '../domain/ports/analytics-insight.repository.js';
import type {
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

/** Un insight sin cambios se conserva hasta un día; luego se refresca. */
export const INSIGHT_TTL_MS = 24 * 60 * 60_000;

/**
 * Los datos solo cambian cuando corre `Collect Metrics` (cada 6 h). Aunque el
 * hash cambie, no regeneramos más seguido para no gastar cuota por ráfagas.
 */
export const INSIGHT_MIN_REFRESH_MS = 6 * 60 * 60_000;

/** El botón manual no puede quemar cuota con clics repetidos. */
export const INSIGHT_FORCE_COOLDOWN_MS = 10 * 60_000;

export interface GetAnalyticsInsightInput {
  readonly brandId: string;
  readonly refresh?: boolean;
  /** Inyectable en tests; por defecto, ahora. */
  readonly now?: Date;
}

/**
 * Interpretación del resumen de Analytics con Gemini.
 *
 * Política de actualización (deliberadamente NO por visita):
 * - cache persistente por marca + hash del snapshot (marca + resumen);
 * - mismo hash y menos de 24 h → se devuelve el cache sin llamar a Gemini;
 * - datos nuevos pero cache de menos de 6 h → se devuelve marcado `stale`;
 * - `refresh: true` fuerza la regeneración salvo dentro de los 10 min.
 *
 * La generación es perezosa: solo ocurre cuando alguien abre la vista.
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
    // Single-flight por marca: dos pestañas con cache frío comparten la
    // misma llamada a Gemini en esta instancia.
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
      // Sin métricas no hay nada que interpretar: no gastamos una llamada.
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
    const generated = await this.generator.generate({
      brandId: brand.id,
      systemPrompt: prompts.systemPrompt,
      userPrompt: prompts.userPrompt,
      mode: 'INSIGHTS',
    });
    const content = parseAnalyticsInsight(generated.text, generated.model);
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
 * Huella canónica del snapshot: incluye la versión del prompt y el contexto
 * de marca. Si Gemini cambia de modelo no invalida el cache; si cambian los
 * datos o el prompt, sí.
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
