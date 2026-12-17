/** Formatting and layout helpers for salary insights. Pure, so they're easy to test. */

/** "₹15.5L"-style compact money in the given currency (locale formatting, no conversion). */
export function formatMoney(n: number, currency: string | null, compact = true): string {
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : undefined, {
      style: currency ? "currency" : "decimal",
      currency: currency ?? undefined,
      notation: compact ? "compact" : "standard",
      maximumFractionDigits: compact ? 1 : 0,
    }).format(n);
  } catch {
    return `${currency ?? ""} ${Math.round(n).toLocaleString()}`.trim();
  }
}

/**
 * Positions (0–100 %) of p25, median and p75 on a track that spans min → max.
 * A single-value range puts everything in the middle.
 */
export function rangePositions(r: { min: number; p25: number; median: number; p75: number; max: number }) {
  const span = r.max - r.min;
  const pos = (v: number) => (span > 0 ? Math.min(100, Math.max(0, ((v - r.min) / span) * 100)) : 50);
  return { p25: pos(r.p25), median: pos(r.median), p75: pos(r.p75) };
}
