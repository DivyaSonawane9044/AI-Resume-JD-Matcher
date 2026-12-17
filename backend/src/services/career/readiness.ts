/**
 * Interview readiness (0–100): pure, so it's easy to test and to explain in the UI.
 *
 *   quality  = mean answer score / 10            (answered questions only)
 *   coverage = answered questions / total questions
 *   readiness = 100 × quality × (0.5 + 0.5 × coverage)
 *
 * So great answers to half the questions give 75, and answering everything badly can't
 * score higher than the answers deserve. No questions or no answers → 0.
 */
export type ReadinessInput = {
  totalQuestions: number;
  /** Scores 0–10 for each answered question (one per question; re-answers replace earlier ones). */
  scores: number[];
};

export function computeReadiness({ totalQuestions, scores }: ReadinessInput): number {
  if (totalQuestions <= 0 || scores.length === 0) return 0;
  const clamped = scores.slice(0, totalQuestions).map((s) => Math.min(10, Math.max(0, Number.isFinite(s) ? s : 0)));
  const quality = clamped.reduce((a, b) => a + b, 0) / clamped.length / 10;
  const coverage = clamped.length / totalQuestions;
  return Math.round(100 * quality * (0.5 + 0.5 * coverage));
}

/** Words for a readiness value, used by both the API (for tests/logs) and the UI copy. */
export function readinessBand(readiness: number): "ready" | "almost" | "practice" {
  if (readiness >= 75) return "ready";
  if (readiness >= 50) return "almost";
  return "practice";
}
