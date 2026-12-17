/**
 * Work-style self-reflection scoring. Pure: answers in, scores + plain-language notes out.
 * Not a psychological or clinical assessment; the copy says so wherever results are shown.
 */
import {
  DIMENSION_COPY,
  DIMENSION_LABELS,
  ENVIRONMENTS_FOR_HIGH,
  ENVIRONMENTS_FOR_LOW,
  PERSONALITY_ITEMS,
  WORK_STYLE_DIMENSIONS,
  type Band,
  type WorkStyleDimension,
} from "../../data/career/personalityItems.js";

export const HIGH_AT = 65;
export const LOW_AT = 35;

export const bandFor = (score: number): Band => (score >= HIGH_AT ? "high" : score <= LOW_AT ? "low" : "mid");

/** Reverse-scored items flip the 1–5 scale (5 → 1, 4 → 2, …). */
export const itemValue = (raw: number, reverse: boolean) => (reverse ? 6 - raw : raw);

/**
 * Score per dimension = mean of its (reverse-adjusted) answers mapped from 1–5 onto 0–100.
 * Missing answers are skipped; a dimension with no answers scores 50.
 */
export function scoreDimensions(answers: Record<string, number>): { dimension: WorkStyleDimension; score: number }[] {
  return WORK_STYLE_DIMENSIONS.map((dimension) => {
    const values = PERSONALITY_ITEMS.filter((i) => i.dimension === dimension && answers[i.id] != null).map((i) =>
      itemValue(answers[i.id]!, i.reverse),
    );
    const mean = values.length ? values.reduce((s, v) => s + v, 0) / values.length : 3;
    return { dimension, score: Math.round(((mean - 1) / 4) * 100) };
  });
}

export type PersonalityReport = {
  dimensions: { dimension: WorkStyleDimension; label: string; score: number; band: Band }[];
  strengths: string[];
  watchOuts: string[];
  environments: string[];
  summary: string;
};

/** Plain-language report from dimension scores. Strengths come from the highest scores, watch-outs from the lowest. */
export function describeScores(scores: { dimension: WorkStyleDimension; score: number }[]): PersonalityReport {
  const dimensions = scores.map((s) => ({ ...s, label: DIMENSION_LABELS[s.dimension], band: bandFor(s.score) }));
  const byScore = [...dimensions].sort((a, b) => b.score - a.score);
  const top = byScore.slice(0, 2);
  const bottom = byScore.slice(-2).reverse();

  const strengths = top.map((d) => DIMENSION_COPY[d.dimension][d.band].strength);
  const watchOuts = [
    ...bottom.map((d) => DIMENSION_COPY[d.dimension][d.band].watchOut),
    // A very high score has its own watch-out (e.g. overcommitting), worth one mention.
    ...top.filter((d) => d.band === "high").slice(0, 1).map((d) => DIMENSION_COPY[d.dimension].high.watchOut),
  ].filter((v, i, all) => all.indexOf(v) === i);

  const environments = [
    ...dimensions.filter((d) => d.band === "high").sort((a, b) => b.score - a.score).map((d) => ENVIRONMENTS_FOR_HIGH[d.dimension]),
    ...dimensions.filter((d) => d.band === "low").map((d) => ENVIRONMENTS_FOR_LOW[d.dimension]).filter((x): x is string => !!x),
  ].slice(0, 3);
  if (!environments.length) {
    environments.push("Balanced teams with a mix of independent and collaborative work, where you can lean on whichever style a task needs");
  }

  const summary =
    top[0] && top[0].band !== "low"
      ? `Your strongest work-style tendencies are ${top.map((d) => d.label.toLowerCase()).join(" and ")}.`
      : "Your answers lean towards a steady, balanced work style.";

  return { dimensions, strengths, watchOuts, environments, summary };
}

export function scorePersonality(answers: Record<string, number>): PersonalityReport {
  return describeScores(scoreDimensions(answers));
}

/** Items as sent to the client (dimension and reverse flags stay server-side so they don't prime answers). */
export const publicItems = () => PERSONALITY_ITEMS.map(({ id, text }) => ({ id, text }));
