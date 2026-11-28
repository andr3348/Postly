import { Inject, Injectable, Logger } from '@nestjs/common';
import { MissingConnectedAccountError } from '../../../shared/errors.js';
import type { ConnectedAccountWithCredentials } from '../../connected-accounts/domain/connected-account.entity.js';
import type { PublicationTarget, TargetPlatform } from '../../publications/domain/target.entity.js';
import {
  PUBLICATION_METRICS_REPOSITORY,
  type MetricsDueTarget,
  type PublicationMetricsRepository,
} from '../../publications/domain/ports/publication-metrics.repository.js';
import {
  DISPATCH_CREDENTIALS,
  type DispatchCredentials,
} from '../domain/ports/dispatch-credentials.port.js';

/** Se refresca una métrica por destino cada 6 h. */
export const METRICS_REFRESH_HOURS = 6;

/** No se consultan posts con más de 30 días: el costo/beneficio deja de valer. */
export const METRICS_LOOKBACK_DAYS = 30;

export interface MetricsDispatchTarget {
  readonly target: PublicationTarget;
  readonly credentials: ConnectedAccountWithCredentials;
  readonly lastCapturedAt: Date | null;
}

export interface MetricsDispatchClaim {
  readonly targets: MetricsDispatchTarget[];
}

export interface ClaimMetricsInput {
  /** Inyectable en tests; por defecto, ahora. */
  readonly now?: Date;
  readonly limit?: number;
}

interface MetricsGroup {
  readonly brandId: string;
  readonly platform: TargetPlatform;
  readonly items: MetricsDueTarget[];
}

/**
 * Selección de destinos para el workflow periódico de métricas. No reserva ni
 * bloquea nada: a diferencia del claim de publicación, leer insights es
 * idempotente y no compite con otro worker. Si un target ya tiene un snapshot
 * reciente, el repositorio lo excluye hasta que venza la ventana de refresco.
 */
@Injectable()
export class ClaimMetricsUseCase {
  private readonly logger = new Logger(ClaimMetricsUseCase.name);

  constructor(
    @Inject(PUBLICATION_METRICS_REPOSITORY)
    private readonly metrics: PublicationMetricsRepository,
    @Inject(DISPATCH_CREDENTIALS) private readonly credentials: DispatchCredentials,
  ) {}

  async execute(input: ClaimMetricsInput = {}): Promise<MetricsDispatchClaim> {
    const now = input.now ?? new Date();
    const limit = input.limit ?? 50;
    const due = await this.metrics.findDueTargets({
      capturedBefore: new Date(now.getTime() - METRICS_REFRESH_HOURS * 60 * 60_000),
      publishedAfter: new Date(now.getTime() - METRICS_LOOKBACK_DAYS * 24 * 60 * 60_000),
      limit,
    });

    const groups = groupByBrandAndPlatform(due);
    const targets: MetricsDispatchTarget[] = [];

    for (const group of groups.values()) {
      let credentials: ConnectedAccountWithCredentials;
      try {
        const found = await this.credentials.getForDispatch(group.brandId, [group.platform]);
        const credential = found.find((item) => item.platform === group.platform);
        if (credential === undefined) {
          continue;
        }
        credentials = credential;
      } catch (error) {
        // Una cuenta desconectada o un token indescifrable no debe tumbar la
        // recolección de las demás marcas. n8n reintenta en el próximo ciclo.
        if (error instanceof MissingConnectedAccountError) {
          this.logger.warn(
            `[metrics] Missing credentials for brand=${group.brandId} platform=${group.platform}; skipping ${group.items.length} target(s)`,
          );
        } else {
          this.logger.error(
            `[metrics] Could not load credentials for brand=${group.brandId} platform=${group.platform}; skipping ${group.items.length} target(s)`,
            error instanceof Error ? error.stack : String(error),
          );
        }
        continue;
      }

      if (credentials.accessToken === null || credentials.externalAccountId === null) {
        this.logger.warn(
          `[metrics] Incomplete credentials for brand=${group.brandId} platform=${group.platform}; skipping ${group.items.length} target(s)`,
        );
        continue;
      }

      // El token puede publicar sin este permiso, pero Graph rechaza
      // `/insights` y Analytics se queda sin Instagram. El log evita que el
      // síntoma se confunda con un problema del chart.
      if (
        group.platform === 'INSTAGRAM' &&
        credentials.scope !== null &&
        !credentials.scope.split(/[\s,]+/).includes('instagram_manage_insights')
      ) {
        this.logger.warn(
          `[metrics] Instagram credentials for brand=${group.brandId} lack instagram_manage_insights; reconnect Facebook to collect IG insights`,
        );
      }

      for (const item of group.items) {
        targets.push({
          target: item.target,
          credentials,
          lastCapturedAt: item.lastCapturedAt,
        });
      }
    }

    return { targets };
  }
}

function groupByBrandAndPlatform(due: MetricsDueTarget[]): Map<string, MetricsGroup> {
  const groups = new Map<string, MetricsGroup>();
  for (const item of due) {
    const key = `${item.brandId}:${item.target.platform}`;
    const group = groups.get(key);
    if (group === undefined) {
      groups.set(key, {
        brandId: item.brandId,
        platform: item.target.platform,
        items: [item],
      });
    } else {
      group.items.push(item);
    }
  }
  return groups;
}
