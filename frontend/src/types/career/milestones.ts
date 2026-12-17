export type Tier = "bronze" | "silver" | "gold";
export type MilestoneCategory = "resume" | "profile" | "applications" | "interview" | "learning" | "quests" | "code" | "community" | "extras";

export type Badge = {
  id: string;
  title: string;
  description: string;
  howToEarn: string;
  tier: Tier;
  category: MilestoneCategory;
  earned: boolean;
  /** Date of the earliest qualifying record, when it can be known. */
  earnedAt: string | null;
  progress: { current: number; target: number };
  /** False when the feature behind this badge isn't available yet. */
  available: boolean;
  link: string;
};

export type Streak = { current: number; longest: number; activeToday: boolean; lastActiveDay: string | null };
export type XpSummary = { xp: number; level: number; levelXp: number; nextLevelXp: number };

export type MilestonesReport = {
  badges: Badge[];
  earnedCount: number;
  total: number;
  streak: Streak;
  xp: XpSummary;
};
