/**
 * Insight estratégico generado por Gemini a partir del resumen de Analytics.
 * `stale` indica que el snapshot de métricas cambió después de generarlo, así
 * que la UI puede ofrecer actualizarlo sin bloquear la lectura.
 */
export interface AnalyticsInsightContent {
  readonly headline: string;
  readonly summary: string;
  readonly recommendations: string[];
}

/** Registro persistido: cache por marca + huella del snapshot analizado. */
export interface StoredAnalyticsInsight extends AnalyticsInsightContent {
  readonly brandId: string;
  readonly dataHash: string;
  readonly model: string;
  readonly tokensUsed: number | null;
  readonly generatedAt: Date;
}

export interface AnalyticsInsightResult {
  readonly insight: AnalyticsInsightContent;
  readonly model: string;
  readonly generatedAt: Date;
  readonly cached: boolean;
  readonly stale: boolean;
}
