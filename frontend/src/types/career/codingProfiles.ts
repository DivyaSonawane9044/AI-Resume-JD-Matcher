/** Mirrors backend models/career/CodingProfile.ts and services/career/codingProfiles.service.ts. */
export const CODING_PLATFORMS = ["github", "codeforces", "leetcode", "hackerrank", "codechef"] as const;
export type CodingPlatform = (typeof CODING_PLATFORMS)[number];
export type CodingHandles = Record<CodingPlatform, string>;

export type CodingProfileResponse = { handles: CodingHandles; suggested: { github: string | null }; updatedAt: string | null };

export type GithubStats = {
  name: string | null;
  publicRepos: number;
  followers: number;
  following: number;
  totalStars: number;
  topLanguages: { language: string; repos: number }[];
  recentRepos: { name: string; url: string; description: string | null; language: string | null; stars: number; updatedAt: string | null }[];
  reposAnalysed: number;
};

export type CodeforcesStats = {
  rating: number | null;
  maxRating: number | null;
  rank: string | null;
  maxRank: string | null;
  contests: number;
  lastContest: { name: string; rank: number; ratingChange: number; date: string } | null;
  ratingHistory: { contest: string; rating: number; date: string }[];
};

export type PlatformStatus = "ok" | "not_found" | "rate_limited" | "error" | "link_only";

type Base = {
  label: string;
  handle: string;
  profileUrl: string;
  status: PlatformStatus;
  message: string | null;
  fetchedAt: string | null;
  cached: boolean;
  stale: boolean;
};
export type PlatformStats =
  | (Base & { platform: "github"; stats: GithubStats | null })
  | (Base & { platform: "codeforces"; stats: CodeforcesStats | null })
  | (Base & { platform: "leetcode" | "hackerrank" | "codechef"; stats: null });

export type CodingStatsResponse = { platforms: PlatformStats[]; ttlHours: number };
