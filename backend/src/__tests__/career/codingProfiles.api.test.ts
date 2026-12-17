import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { connectDB, disconnectDB } from "../../config/db.js";
import { authRouter } from "../../routes/auth.routes.js";
import { codingProfilesRouter } from "../../routes/career/codingProfiles.routes.js";
import { errorHandler, notFound } from "../../middleware/errorHandler.js";
import { CodingProfileModel } from "../../models/career/CodingProfile.js";
import { ProfileModel } from "../../models/Profile.js";
import { UserModel } from "../../models/User.js";

/* Minimal app with the router mounted the way routes/index.ts will mount it. Global fetch is mocked: no network. */
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/auth", authRouter);
app.use("/api/coding-profiles", codingProfilesRouter);
app.use("/api", notFound);
app.use(errorHandler);

const alice = request.agent(app);
const realFetch = globalThis.fetch;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

const GH_USER = { login: "asha", name: "Asha Rao", public_repos: 4, followers: 12, following: 3 };
const GH_REPOS = [
  { name: "shoplens", html_url: "https://github.com/asha/shoplens", description: "Price tracker", language: "TypeScript", stargazers_count: 5, fork: false, pushed_at: "2026-12-10T00:00:00Z" },
  { name: "dsa", html_url: "https://github.com/asha/dsa", description: null, language: "JavaScript", stargazers_count: 1, fork: false, pushed_at: "2026-12-01T00:00:00Z" },
  { name: "api", html_url: "javascript:alert(1)", description: null, language: "TypeScript", stargazers_count: 0, fork: false, pushed_at: "2026-11-01T00:00:00Z" },
  { name: "forked-lib", html_url: "https://github.com/asha/forked-lib", language: "Go", stargazers_count: 900, fork: true },
];
const CF_INFO = { status: "OK", result: [{ handle: "asha_cf", rating: 1432, maxRating: 1510, rank: "specialist", maxRank: "specialist" }] };
const CF_RATING = {
  status: "OK",
  result: [
    { contestName: "Round 1", rank: 3000, oldRating: 0, newRating: 1200, ratingUpdateTimeSeconds: 1760000000 },
    { contestName: "Round 2", rank: 1500, oldRating: 1200, newRating: 1432, ratingUpdateTimeSeconds: 1765000000 },
  ],
};

type Route = (url: string) => Response | Promise<Response>;
function mockFetch(route: Route) {
  const fn = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith("https://api.github.com/")) expect(new Headers(init?.headers).get("user-agent")).toBe("ResumeMatch-AI");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    return route(url);
  });
  globalThis.fetch = fn as unknown as typeof fetch;
  return fn;
}

const happy: Route = (url) => {
  if (url === "https://api.github.com/users/asha") return json(GH_USER);
  if (url === "https://api.github.com/users/asha/repos?per_page=100&sort=updated") return json(GH_REPOS);
  if (url.startsWith("https://codeforces.com/api/user.info?handles=asha_cf")) return json(CF_INFO);
  if (url.startsWith("https://codeforces.com/api/user.rating?handle=asha_cf")) return json(CF_RATING);
  return json({ message: "unexpected" }, 500);
};

let userId = "";
beforeAll(async () => {
  await connectDB();
  await alice.post("/api/auth/signup").send({ name: "Asha Rao", email: "asha@coding.dev", password: "secret123" });
  userId = String((await UserModel.findOne({ email: "asha@coding.dev" }))!._id);
});
afterEach(() => {
  globalThis.fetch = realFetch;
});
afterAll(disconnectDB);

describe("coding profiles: handles", () => {
  it("requires login", async () => {
    expect((await request(app).get("/api/coding-profiles")).status).toBe(401);
    expect((await request(app).get("/api/coding-profiles/stats")).status).toBe(401);
  });

  it("suggests the GitHub handle from the profile before the first save", async () => {
    await ProfileModel.updateOne({ userId }, { $set: { "personal.githubUrl": "https://github.com/asha" } }, { upsert: true });
    const res = await alice.get("/api/coding-profiles");
    expect(res.status).toBe(200);
    expect(res.body.handles).toEqual({ github: "", codeforces: "", leetcode: "", hackerrank: "", codechef: "" });
    expect(res.body.suggested.github).toBe("asha");
  });

  it("validates formats and saves pasted URLs as handles", async () => {
    const bad = await alice.put("/api/coding-profiles").send({ github: "-nope-", codechef: "9lives" });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.map((d: { path: string }) => d.path).sort()).toEqual(["codechef", "github"]);

    const ok = await alice.put("/api/coding-profiles").send({ github: "https://github.com/asha", codeforces: "asha_cf", leetcode: "@asha_lc" });
    expect(ok.status).toBe(200);
    expect(ok.body.handles).toMatchObject({ github: "asha", codeforces: "asha_cf", leetcode: "asha_lc", hackerrank: "", codechef: "" });
    expect(ok.body.suggested.github).toBeNull();
  });
});

describe("coding profiles: public stats", () => {
  it("reads GitHub and Codeforces, links the rest, and caches for 6 hours", async () => {
    const fetchMock = mockFetch(happy);
    const res = await alice.get("/api/coding-profiles/stats");
    expect(res.status).toBe(200);
    const by = Object.fromEntries(res.body.platforms.map((p: { platform: string }) => [p.platform, p]));
    expect(Object.keys(by).sort()).toEqual(["codeforces", "github", "leetcode"]);

    expect(by.github).toMatchObject({ status: "ok", cached: false, stale: false, profileUrl: "https://github.com/asha" });
    expect(by.github.stats).toMatchObject({ name: "Asha Rao", publicRepos: 4, followers: 12, totalStars: 6, reposAnalysed: 3 });
    // Forks don't count towards languages; ties sort by name.
    expect(by.github.stats.topLanguages).toEqual([
      { language: "TypeScript", repos: 2 },
      { language: "JavaScript", repos: 1 },
    ]);
    // An unsafe repo URL from upstream is replaced with a github.com one.
    expect(by.github.stats.recentRepos.map((r: { url: string }) => r.url)).toEqual(["https://github.com/asha/shoplens", "https://github.com/asha/dsa", "https://github.com/asha/api"]);

    expect(by.codeforces).toMatchObject({ status: "ok", profileUrl: "https://codeforces.com/profile/asha_cf" });
    expect(by.codeforces.stats).toMatchObject({ rating: 1432, maxRating: 1510, rank: "specialist", contests: 2 });
    expect(by.codeforces.stats.lastContest).toMatchObject({ name: "Round 2", rank: 1500, ratingChange: 232 });

    expect(by.leetcode).toMatchObject({ status: "link_only", stats: null, message: "Stats not available via an official API", profileUrl: "https://leetcode.com/u/asha_lc/" });
    expect(fetchMock).toHaveBeenCalledTimes(4);

    // Second visit: served from the Mongo cache, no network.
    const again = await alice.get("/api/coding-profiles/stats");
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(again.body.platforms.find((p: { platform: string }) => p.platform === "github")).toMatchObject({ status: "ok", cached: true });
  });

  it("reports a missing user per platform without failing the others", async () => {
    await alice.put("/api/coding-profiles").send({ github: "ghost-user", codeforces: "asha_cf" });
    mockFetch((url) => (url.startsWith("https://api.github.com/users/ghost-user") ? json({ message: "Not Found" }, 404) : happy(url)));
    const res = await alice.get("/api/coding-profiles/stats");
    expect(res.status).toBe(200);
    const by = Object.fromEntries(res.body.platforms.map((p: { platform: string }) => [p.platform, p]));
    expect(by.github).toMatchObject({ status: "not_found", stats: null, message: "No GitHub user with that name." });
    expect(by.codeforces).toMatchObject({ status: "ok", cached: true });

    await alice.put("/api/coding-profiles").send({ codeforces: "nobody_here" });
    mockFetch((url) =>
      url.includes("codeforces.com") ? json({ status: "FAILED", comment: "handles: User with handle nobody_here not found" }, 400) : happy(url),
    );
    const cf = await alice.get("/api/coding-profiles/stats");
    expect(cf.body.platforms.find((p: { platform: string }) => p.platform === "codeforces")).toMatchObject({ status: "not_found" });
  });

  it("handles GitHub's rate limit: stale cache when there is one, a clear message when not", async () => {
    await alice.put("/api/coding-profiles").send({ github: "asha", codeforces: "" });
    // Make the cached GitHub result 7 hours old, so a refresh is attempted.
    await CodingProfileModel.updateOne({ userId }, { $set: { "statsCache.github.fetchedAt": new Date(Date.now() - 7 * 3_600_000) } });
    const limited = () => json({ message: "API rate limit exceeded for 1.2.3.4." }, 403, { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1781000000" });
    mockFetch(limited);

    const stale = await alice.get("/api/coding-profiles/stats");
    const gh = stale.body.platforms.find((p: { platform: string }) => p.platform === "github");
    // The handle changed (ghost-user → asha), so the old cache was dropped: nothing stale to show.
    expect(gh).toMatchObject({ status: "rate_limited", stats: null });
    expect(gh.message).toMatch(/hourly limit/);

    // Now with a good cached result that has expired.
    mockFetch(happy);
    await CodingProfileModel.updateOne({ userId }, { $unset: { "statsCache.github": "" } });
    await alice.get("/api/coding-profiles/stats");
    await CodingProfileModel.updateOne({ userId }, { $set: { "statsCache.github.fetchedAt": new Date(Date.now() - 7 * 3_600_000) } });
    mockFetch(limited);
    const res = await alice.get("/api/coding-profiles/stats");
    expect(res.body.platforms.find((p: { platform: string }) => p.platform === "github")).toMatchObject({ status: "ok", stale: true, cached: true });
  });

  it("treats timeouts and network errors as a per-platform error", async () => {
    await CodingProfileModel.updateOne({ userId }, { $unset: { statsCache: "" } });
    mockFetch(() => {
      throw Object.assign(new Error("timed out"), { name: "TimeoutError" });
    });
    const res = await alice.get("/api/coding-profiles/stats");
    expect(res.status).toBe(200);
    expect(res.body.platforms.find((p: { platform: string }) => p.platform === "github")).toMatchObject({ status: "error", message: "The service took too long to answer." });
  });
});
