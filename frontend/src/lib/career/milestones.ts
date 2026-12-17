import type { Badge, Tier } from "../../types/career/milestones";

const SEEN_KEY = "rjm-milestones-seen";

/** Badge ids the user had already seen earned on their last visit, or null on the first visit. */
export function loadSeenBadges(): string[] | null {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return null;
  }
}

export function saveSeenBadges(ids: string[]) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
  } catch {
    // Private mode / storage full: the celebration just shows again next time.
  }
}

/** Earned badges not in `seen` (all earned ones on a first visit). */
export function newlyEarned(badges: Badge[], seen: string[] | null): Badge[] {
  const set = new Set(seen ?? []);
  return badges.filter((b) => b.earned && !set.has(b.id));
}

export const TIER_LABEL: Record<Tier, string> = { bronze: "Bronze", silver: "Silver", gold: "Gold" };

/** Semantic-token classes only (the palette is themeable). The tier is always written out too. */
export const TIER_CLASSES: Record<Tier, { chip: string; icon: string }> = {
  bronze: { chip: "border-border-strong bg-surface-2 text-fg", icon: "bg-surface-2 text-fg" },
  silver: { chip: "border-transparent bg-accent-soft text-accent-text", icon: "bg-accent-soft text-accent-text" },
  gold: { chip: "border-transparent bg-warning-soft text-warning", icon: "bg-warning-soft text-warning" },
};

/** Earned first by most recent date (undated last), then by tier. */
export function sortEarned(badges: Badge[]): Badge[] {
  const tierRank: Record<Tier, number> = { gold: 0, silver: 1, bronze: 2 };
  return [...badges].sort(
    (a, b) =>
      (b.earnedAt ? Date.parse(b.earnedAt) : 0) - (a.earnedAt ? Date.parse(a.earnedAt) : 0) || tierRank[a.tier] - tierRank[b.tier],
  );
}

/** Locked: available ones closest to done first, unavailable features last. */
export function sortLocked(badges: Badge[]): Badge[] {
  const pct = (b: Badge) => (b.progress.target ? b.progress.current / b.progress.target : 0);
  return [...badges].sort((a, b) => Number(b.available) - Number(a.available) || pct(b) - pct(a));
}
