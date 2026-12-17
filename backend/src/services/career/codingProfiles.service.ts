/**
 * Coding profiles: the user's handles on GitHub, Codeforces, LeetCode, HackerRank and CodeChef,
 * and the PUBLIC stats we can read for them through official APIs.
 *
 *  - GitHub REST API (unauthenticated: 60 requests/hour per server IP; 403/429 handled gracefully)
 *  - Codeforces API (user.info + user.rating)
 *  - LeetCode, HackerRank, CodeChef have no official public API, so we only link to the profile.
 *
 * Successful lookups are cached in Mongo for 6 hours (on the CodingProfile document); "user not
 * found" for 1 hour. When a platform is rate limited or down we serve the last good result, marked
 * stale. Each platform fails on its own: one error never fails the whole response.
 */
import { ProfileModel } from "../../models/Profile.js";
import {
  CODING_PLATFORMS,
  CodingProfileModel,
  handlesOf,
  type CachedStats,
  type CodingHandles,
  type CodingPlatform,
} from "../../models/career/CodingProfile.js";
import { normaliseHandle, HANDLE_RULES, type UpdateCodingProfileInput } from "../../schemas/career/codingProfile.schema.js";
import { logger } from "../../utils/logger.js";

export const STATS_TTL_MS = 6 * 60 * 60 * 1000;
export const NOT_FOUND_TTL_MS = 60 * 60 * 1000;
export const FETCH_TIMEOUT_MS = 8_000;
const USER_AGENT = "ResumeMatch-AI";
const NO_API_NOTE = "Stats not available via an official API";

export const PLATFORM_LABELS: Record<CodingPlatform, string> = {
  github: "GitHub",
  codeforces: "Codeforces",
  leetcode: "LeetCode",
  hackerrank: "HackerRank",
  codechef: "CodeChef",
};

export function profileUrl(platform: CodingPlatform, handle: string): string {
  const h = encodeURIComponent(handle);
  switch (platform) {
    case "github":
      return `https://github.com/${h}`;
    case "codeforces":
      return `https://codeforces.com/profile/${h}`;
    case "leetcode":
      return `https://leetcode.com/u/${h}/`;
    case "hackerrank":
      return `https://www.hackerrank.com/profile/${h}`;
    case "codechef":
      return `https://www.codechef.com/users/${h}`;
  }
}

// ------------------------------------------------------------------ handles

/** GET /api/coding-profiles. Before the first save, the GitHub handle is suggested from the profile's GitHub URL. */
export async function getCodingProfile(userId: string) {
  const doc = await CodingProfileModel.findOne({ userId }).lean();
  let suggestedGithub: string | null = null;
  if (!doc?.github) {
    const profile = await ProfileModel.findOne({ userId }, { "personal.githubUrl": 1 }).lean();
    const url = profile?.personal?.githubUrl ?? "";
    const handle = url ? normaliseHandle("github", url) : "";
    if (handle && handle !== url.trim() && HANDLE_RULES.github.pattern.test(handle)) suggestedGithub = handle;
  }
  return { handles: handlesOf(doc), suggested: { github: suggestedGithub }, updatedAt: doc?.updatedAt ?? null };
}

/** PUT /api/coding-profiles. A changed handle drops that platform's cached stats. */
export async function updateCodingProfile(userId: string, input: UpdateCodingProfileInput) {
  const current = handlesOf(await CodingProfileModel.findOne({ userId }).lean());
  const $set: Record<string, string> = {};
  const $unset: Record<string, ""> = {};
  for (const p of CODING_PLATFORMS) {
    const next = input[p];
    if (next === undefined || next === current[p]) continue;
    $set[p] = next;
    $unset[`statsCache.${p}`] = "";
  }
  if (Object.keys($set).length) {
    await CodingProfileModel.updateOne({ userId }, { $set, ...(Object.keys($unset).length ? { $unset } : {}) }, { upsert: true });
  }
  return getCodingProfile(userId);
}

// ------------------------------------------------------------------ fetching

export type FetchStatus = "ok" | "not_found" | "rate_limited" | "error";
type Lookup<T> = { status: FetchStatus; data: T | null; message: string | null };

export type GithubStats = {
  name: string | null;
  publicRepos: number;
  followers: number;
  following: number;
  totalStars: number;
  /** Language → number of the user's own (non-fork) repos where it's the main language. */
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

class HttpFailure extends Error {
  constructor(
    readonly status: FetchStatus,
    message: string,
  ) {
    super(message);
  }
}

async function getJson(url: string, headers: Record<string, string>): Promise<{ res: Response; body: unknown }> {
  let res: Response;
  try {
    res = await fetch(url, { headers, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  } catch (err) {
    const timeout = (err as Error)?.name === "TimeoutError" || (err as Error)?.name === "AbortError";
    throw new HttpFailure("error", timeout ? "The service took too long to answer." : "Couldn't reach the service.");
  }
  const body = await res.json().catch(() => null);
  return { res, body };
}

const str = (v: unknown) => (typeof v === "string" && v ? v : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

function githubFailure(res: Response, body: unknown): HttpFailure {
  if (res.status === 404) return new HttpFailure("not_found", "No GitHub user with that name.");
  const remaining = res.headers.get("x-ratelimit-remaining");
  const looksLimited = res.status === 429 || (res.status === 403 && (remaining === "0" || /rate limit/i.test(String((body as { message?: unknown })?.message ?? ""))));
  if (looksLimited) {
    const reset = Number(res.headers.get("x-ratelimit-reset"));
    const when = Number.isFinite(reset) && reset > 0 ? ` after ${new Date(reset * 1000).toISOString().slice(11, 16)} UTC` : " later";
    return new HttpFailure("rate_limited", `GitHub's hourly limit for public lookups was reached. Try again${when}.`);
  }
  return new HttpFailure("error", `GitHub answered with an error (${res.status}).`);
}

export async function fetchGithubStats(handle: string): Promise<GithubStats> {
  const headers = { "User-Agent": USER_AGENT, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
  const base = `https://api.github.com/users/${encodeURIComponent(handle)}`;

  const user = await getJson(base, headers);
  if (!user.res.ok) throw githubFailure(user.res, user.body);
  const u = (user.body ?? {}) as Record<string, unknown>;

  const repos = await getJson(`${base}/repos?per_page=100&sort=updated`, headers);
  if (!repos.res.ok) throw githubFailure(repos.res, repos.body);
  const own = (Array.isArray(repos.body) ? (repos.body as Record<string, unknown>[]) : []).filter((r) => !r.fork);

  const languages = new Map<string, number>();
  for (const r of own) {
    const lang = str(r.language);
    if (lang) languages.set(lang, (languages.get(lang) ?? 0) + 1);
  }
  const safeRepoUrl = (r: Record<string, unknown>) => {
    const url = str(r.html_url);
    return url?.startsWith("https://github.com/") ? url : `https://github.com/${encodeURIComponent(handle)}/${encodeURIComponent(String(r.name ?? ""))}`;
  };

  return {
    name: str(u.name),
    publicRepos: num(u.public_repos),
    followers: num(u.followers),
    following: num(u.following),
    totalStars: own.reduce((s, r) => s + num(r.stargazers_count), 0),
    topLanguages: [...languages]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 8)
      .map(([language, repos]) => ({ language, repos })),
    recentRepos: own.slice(0, 6).map((r) => ({
      name: String(r.name ?? ""),
      url: safeRepoUrl(r),
      description: str(r.description),
      language: str(r.language),
      stars: num(r.stargazers_count),
      updatedAt: str(r.pushed_at) ?? str(r.updated_at),
    })),
    reposAnalysed: own.length,
  };
}

function codeforcesFailure(res: Response, body: unknown): HttpFailure {
  const comment = String((body as { comment?: unknown })?.comment ?? "");
  if (/not found/i.test(comment)) return new HttpFailure("not_found", "No Codeforces user with that handle.");
  if (res.status === 429 || /limit exceeded/i.test(comment)) return new HttpFailure("rate_limited", "Codeforces is limiting requests right now. Try again in a minute.");
  return new HttpFailure("error", `Codeforces answered with an error (${res.status}).`);
}

export async function fetchCodeforcesStats(handle: string): Promise<CodeforcesStats> {
  const headers = { "User-Agent": USER_AGENT };
  const info = await getJson(`https://codeforces.com/api/user.info?handles=${encodeURIComponent(handle)}`, headers);
  const infoBody = info.body as { status?: string; result?: Record<string, unknown>[] } | null;
  if (!info.res.ok || infoBody?.status !== "OK") throw codeforcesFailure(info.res, info.body);
  const u = infoBody.result?.[0] ?? {};

  const rating = await getJson(`https://codeforces.com/api/user.rating?handle=${encodeURIComponent(handle)}`, headers);
  const ratingBody = rating.body as { status?: string; result?: Record<string, unknown>[] } | null;
  if (!rating.res.ok || ratingBody?.status !== "OK") throw codeforcesFailure(rating.res, rating.body);
  const changes = Array.isArray(ratingBody.result) ? ratingBody.result : [];
  const date = (c: Record<string, unknown>) => new Date(num(c.ratingUpdateTimeSeconds) * 1000).toISOString();
  const last = changes[changes.length - 1];

  return {
    rating: typeof u.rating === "number" ? u.rating : null,
    maxRating: typeof u.maxRating === "number" ? u.maxRating : null,
    rank: str(u.rank),
    maxRank: str(u.maxRank),
    contests: changes.length,
    lastContest: last
      ? { name: String(last.contestName ?? ""), rank: num(last.rank), ratingChange: num(last.newRating) - num(last.oldRating), date: date(last) }
      : null,
    ratingHistory: changes.slice(-30).map((c) => ({ contest: String(c.contestName ?? ""), rating: num(c.newRating), date: date(c) })),
  };
}

async function lookup<T>(fn: () => Promise<T>, platform: CodingPlatform): Promise<Lookup<T>> {
  try {
    return { status: "ok", data: await fn(), message: null };
  } catch (err) {
    if (err instanceof HttpFailure) return { status: err.status, data: null, message: err.message };
    logger.warn(`coding stats ${platform} failed: ${(err as Error)?.message}`);
    return { status: "error", data: null, message: "Something went wrong reading these stats." };
  }
}

// ------------------------------------------------------------------ stats

export type PlatformStats = {
  platform: CodingPlatform;
  label: string;
  handle: string;
  profileUrl: string;
  status: FetchStatus | "link_only";
  stats: GithubStats | CodeforcesStats | null;
  message: string | null;
  fetchedAt: Date | null;
  cached: boolean;
  /** True when a fresh lookup failed and this is the last good result. */
  stale: boolean;
};

const FETCHERS: Partial<Record<CodingPlatform, (handle: string) => Promise<unknown>>> = {
  github: fetchGithubStats,
  codeforces: fetchCodeforcesStats,
};

function isFresh(entry: CachedStats | undefined, handle: string, now: Date) {
  if (!entry || entry.handle !== handle) return false;
  const age = now.getTime() - new Date(entry.fetchedAt).getTime();
  return entry.status === "ok" ? age < STATS_TTL_MS : entry.status === "not_found" ? age < NOT_FOUND_TTL_MS : false;
}

/** GET /api/coding-profiles/stats */
export async function getCodingStats(userId: string, now = new Date()) {
  const doc = await CodingProfileModel.findOne({ userId }).lean();
  const handles: CodingHandles = handlesOf(doc);
  const cache = (doc?.statsCache ?? {}) as Partial<Record<CodingPlatform, CachedStats>>;
  const updates: Record<string, CachedStats> = {};

  const platforms = await Promise.all(
    CODING_PLATFORMS.filter((p) => handles[p]).map(async (platform): Promise<PlatformStats> => {
      const handle = handles[platform];
      const base = { platform, label: PLATFORM_LABELS[platform], handle, profileUrl: profileUrl(platform, handle) };
      const fetcher = FETCHERS[platform];
      if (!fetcher) return { ...base, status: "link_only", stats: null, message: NO_API_NOTE, fetchedAt: null, cached: false, stale: false };

      const entry = cache[platform];
      if (isFresh(entry, handle, now)) {
        return { ...base, status: entry!.status as FetchStatus, stats: (entry!.data ?? null) as PlatformStats["stats"], message: entry!.message, fetchedAt: entry!.fetchedAt, cached: true, stale: false };
      }

      const result = await lookup(() => fetcher(handle), platform);
      if (result.status === "ok" || result.status === "not_found") {
        updates[`statsCache.${platform}`] = { handle, status: result.status, data: result.data, message: result.message, fetchedAt: now };
        return { ...base, status: result.status, stats: result.data as PlatformStats["stats"], message: result.message, fetchedAt: now, cached: false, stale: false };
      }
      // Rate limited or down: fall back to the last good result for this handle, if any.
      if (entry && entry.handle === handle && entry.status === "ok") {
        return { ...base, status: "ok", stats: entry.data as PlatformStats["stats"], message: `${result.message} Showing the last saved stats.`, fetchedAt: entry.fetchedAt, cached: true, stale: true };
      }
      return { ...base, status: result.status, stats: null, message: result.message, fetchedAt: null, cached: false, stale: false };
    }),
  );

  if (Object.keys(updates).length) await CodingProfileModel.updateOne({ userId }, { $set: updates }).catch((err) => logger.warn(`coding stats cache write failed: ${err}`));
  return { platforms, ttlHours: STATS_TTL_MS / 3_600_000 };
}
