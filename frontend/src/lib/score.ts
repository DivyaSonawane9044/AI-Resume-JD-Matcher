export type ScoreBand = { label: string; tone: "success" | "warning" | "danger"; color: string };

/** One source of truth for score thresholds (also used by Divya's mood in phase 5). */
export function scoreBand(score: number): ScoreBand {
  if (score >= 75) return { label: "Strong match", tone: "success", color: "var(--success)" };
  if (score >= 50) return { label: "Partial match", tone: "warning", color: "var(--warning)" };
  return { label: "Needs work", tone: "danger", color: "var(--danger)" };
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  return new Intl.DateTimeFormat(undefined, opts).format(new Date(iso));
}
