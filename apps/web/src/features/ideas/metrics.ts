/**
 * Métricas de tiempos del flujo Ideas → Publicación (solo `localStorage`,
 * sin backend). Sirven para medir en tesis el ahorro de tiempo: cada evento
 * guarda marca, instante y milisegundos desde el inicio del chat.
 * Para exportar: `JSON.stringify(getIdeaMetrics())` en la consola.
 */
export type IdeaMetricEvent =
  | "ideas_generated"
  | "brief_generated"
  | "handoff_accepted"
  | "draft_created";

export interface IdeaMetric {
  readonly event: IdeaMetricEvent;
  readonly brandId: string;
  /** Instante ISO del evento. */
  readonly at: string;
  /** Milisegundos desde el inicio del chat (0 si se desconoce). */
  readonly elapsedMs: number;
  /** Referencia opcional: título de la idea o id del borrador. */
  readonly ref?: string;
}

const STORAGE_KEY = "postly:idea-metrics";
const MAX_ENTRIES = 200;

export function logIdeaMetric(
  event: IdeaMetricEvent,
  brandId: string,
  elapsedMs: number,
  ref?: string,
): void {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown =
      raw === null || raw === "" ? [] : JSON.parse(raw);
    const entries: IdeaMetric[] = Array.isArray(parsed) ? parsed : [];
    entries.push({
      event,
      brandId,
      at: new Date().toISOString(),
      elapsedMs: Math.max(0, Math.round(elapsedMs)),
      ...(ref === undefined || ref === "" ? {} : { ref }),
    });
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(entries.slice(-MAX_ENTRIES)),
    );
  } catch {
    // Métricas best-effort: nunca rompen el flujo.
  }
}

export function getIdeaMetrics(): IdeaMetric[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null || raw === "") return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as IdeaMetric[]) : [];
  } catch {
    return [];
  }
}
