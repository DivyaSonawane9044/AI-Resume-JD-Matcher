/**
 * Skill-gap ranking: pure (no DB), so it's tested directly.
 *
 * Every missing keyword from the user's analyses (plus any keywords from pasted target JDs)
 * scores the sum of its recency weights: weight = 0.5 ^ (age in days / HALF_LIFE_DAYS).
 * So a skill missing from 3 analyses this week beats one missing from 4 analyses last year.
 * Skills the user has marked "learned" are excluded.
 */
export const HALF_LIFE_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

export type GapSourceAnalysis = {
  id: string;
  jobTitle: string;
  createdAt: Date | string;
  missingKeywords: string[];
};

export type SkillGap = {
  name: string;
  /** Number of analyses / target JDs where the skill was missing. */
  frequency: number;
  /** frequency × recency, rounded to 2 decimals. Higher = learn first. */
  score: number;
  lastSeen: string | null;
  analyses: { id: string; jobTitle: string }[];
};

export type SkillGapInput = {
  analyses: GapSourceAnalysis[];
  /** Keywords per pasted target JD (each list counts as one "fresh" occurrence). */
  targetKeywords?: string[][];
  learned?: string[];
  now?: Date;
  limit?: number;
};

const key = (s: string) => s.trim().toLowerCase();

export function recencyWeight(createdAt: Date | string, now: Date): number {
  const age = Math.max(0, now.getTime() - new Date(createdAt).getTime()) / DAY;
  return Math.pow(0.5, age / HALF_LIFE_DAYS);
}

export function rankSkillGaps({ analyses, targetKeywords = [], learned = [], now = new Date(), limit = 20 }: SkillGapInput): SkillGap[] {
  const skip = new Set(learned.map(key));
  const acc = new Map<string, { name: string; frequency: number; score: number; lastSeen: number; analyses: SkillGap["analyses"] }>();

  const add = (raw: string, weight: number, at: number, analysis?: { id: string; jobTitle: string }) => {
    const k = key(raw);
    if (!k || skip.has(k)) return;
    const entry = acc.get(k) ?? { name: raw.trim(), frequency: 0, score: 0, lastSeen: -Infinity, analyses: [] };
    entry.frequency += 1;
    entry.score += weight;
    if (at > entry.lastSeen) {
      entry.lastSeen = at;
      entry.name = raw.trim(); // most recent spelling wins
    }
    if (analysis) entry.analyses.push(analysis);
    acc.set(k, entry);
  };

  for (const a of analyses) {
    const at = new Date(a.createdAt).getTime();
    const w = recencyWeight(a.createdAt, now);
    // A keyword listed twice in one analysis still counts once.
    const unique = [...new Map(a.missingKeywords.map((m) => [key(m), m])).values()];
    for (const m of unique) add(m, w, at, { id: a.id, jobTitle: a.jobTitle });
  }
  for (const list of targetKeywords) {
    const unique = [...new Map(list.map((m) => [key(m), m])).values()];
    for (const m of unique) add(m, 1, now.getTime());
  }

  return [...acc.values()]
    .map((e) => ({
      name: e.name,
      frequency: e.frequency,
      score: Math.round(e.score * 100) / 100,
      lastSeen: Number.isFinite(e.lastSeen) ? new Date(e.lastSeen).toISOString() : null,
      analyses: e.analyses,
    }))
    .sort((a, b) => b.score - a.score || b.frequency - a.frequency || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/** Analyses that list `skill` as missing: learning it would raise their keyword coverage. */
export function analysesImprovedBy<T extends { missingKeywords: string[] }>(skill: string, analyses: T[]): T[] {
  const k = key(skill);
  return analyses.filter((a) => a.missingKeywords.some((m) => key(m) === k));
}
