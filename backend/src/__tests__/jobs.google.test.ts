import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "../config/env.js";
import { buildSources, sourceCatalog } from "../services/jobs/sources/index.js";
import { JSEARCH_REFRESH_MINUTES, jsearchSource, parseQueries } from "../services/jobs/sources/jsearch.js";
import { parseGoogleSalary, relativeToDate, SERPAPI_REFRESH_MINUTES, serpapiSource, stableJobId } from "../services/jobs/sources/serpapi.js";
import { logger } from "../utils/logger.js";

/**
 * Google for Jobs via JSearch (RapidAPI) and SerpApi.
 * The fixtures are HAND-BUILT from each provider's documented response format: no API key was
 * available, so these adapters have NOT been checked against live responses. No network: fetch is mocked.
 */
const fixture = (name: string) => readFileSync(fileURLToPath(new URL(`./fixtures/jobs/${name}`, import.meta.url)), "utf8");
const json = (body: string, status = 200) => new Response(body, { status, headers: { "Content-Type": "application/json" } });

const JSEARCH_KEY = "jsearch-secret-key-123";
const SERPAPI_KEY = "serpapi-secret-key-456";

let respond: (url: URL) => Response = () => new Response("not found", { status: 404 });
const fetchMock = vi.fn(async (url: string | URL, _init?: RequestInit) => respond(new URL(String(url))));

beforeEach(() => {
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function spyLogs() {
  const spies = [vi.spyOn(logger, "info"), vi.spyOn(logger, "warn"), vi.spyOn(logger, "error"), vi.spyOn(console, "log"), vi.spyOn(console, "warn"), vi.spyOn(console, "error")];
  return () => JSON.stringify(spies.flatMap((s) => s.mock.calls));
}

describe("JSearch adapter (hand-built fixture from the documented format, not a live response)", () => {
  const make = (queries = ["software developer in India"]) => jsearchSource({ apiKey: JSEARCH_KEY, queries, country: "IN" });
  beforeEach(() => {
    respond = () => json(fixture("jsearch-search.json"));
  });

  it("sends the documented params and RapidAPI headers, with a timeout and no key in the URL", async () => {
    await make().fetch();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [rawUrl, init] = fetchMock.mock.calls[0]!;
    const url = new URL(String(rawUrl));
    expect(`${url.origin}${url.pathname}`).toBe("https://jsearch.p.rapidapi.com/search");
    expect(Object.fromEntries(url.searchParams)).toEqual({ query: "software developer in India", page: "1", num_pages: "1", country: "in", date_posted: "week" });
    expect(String(rawUrl)).not.toContain(JSEARCH_KEY);
    const headers = init?.headers as Record<string, string>;
    expect(headers["X-RapidAPI-Key"]).toBe(JSEARCH_KEY);
    expect(headers["X-RapidAPI-Host"]).toBe("jsearch.p.rapidapi.com");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it("normalises a listing: publisher attribution, apply link, logo, stated salary, dates, mode, type", async () => {
    const jobs = await make().fetch();
    expect(jobs).toHaveLength(2); // the third item has a non-http apply link and is skipped
    const fs = jobs.find((j) => j.sourceJobId === "aB3xYz_full-stack-1==")!;
    expect(fs).toMatchObject({
      source: "jsearch",
      title: "Full Stack Developer (React & Node.js)",
      originalUrl: "https://in.linkedin.com/jobs/view/full-stack-developer-at-acme-1234567890",
      applyUrl: "https://in.linkedin.com/jobs/view/full-stack-developer-at-acme-1234567890",
      attribution: { name: "via LinkedIn on Google for Jobs (JSearch)" },
      company: { name: "Acme Software Pvt Ltd", domain: "acme-software.example", logoUrl: "https://encrypted-tbn0.gstatic.com/images?q=tbn:acme-logo" },
      location: "Bengaluru, Karnataka, India",
      city: "Bengaluru",
      country: "India",
      workMode: "unknown", // job_is_remote: false doesn't say onsite or hybrid
      employmentType: "full_time",
      salary: { min: 80000, max: 120000, currency: "INR", period: "month", disclosed: true },
      experienceMin: 3,
      category: "Full Stack",
    });
    expect(fs.attribution.url).toMatch(/^https:\/\/www\.google\.com\/search/);
    expect(fs.postedAt).toEqual(new Date("2026-12-14T08:30:00.000Z"));
    expect(fs.deadline).toEqual(new Date("2027-01-15T00:00:00.000Z"));
    expect(fs.description).not.toMatch(/<\/?[a-z][^>]*>/i);
    expect(fs.description).toContain("• 3+ years of experience");

    const react = jobs.find((j) => j.sourceJobId === "cD4wVu_react-remote-2==")!;
    expect(react).toMatchObject({
      workMode: "remote",
      employmentType: "contract",
      salary: { disclosed: false, min: null },
      attribution: { name: "via Naukri.com on Google for Jobs (JSearch)", url: "https://www.naukri.com/job-listings-react-developer-globex-987654" },
      company: { name: "Globex Digital", domain: null, logoUrl: null },
      country: "India",
    });
    expect(react.postedAt).toEqual(new Date(1765800000 * 1000)); // falls back to the timestamp
  });

  it("runs one request per query and de-duplicates the same job across queries", async () => {
    const jobs = await make(["a", "b"]).fetch();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(jobs).toHaveLength(2);
  });

  it("respects the quota: 12h refresh with the same hard floor for forced refreshes", () => {
    expect(make()).toMatchObject({ id: "jsearch:in", refreshIntervalMinutes: JSEARCH_REFRESH_MINUTES, minIntervalMinutes: JSEARCH_REFRESH_MINUTES });
    expect(JSEARCH_REFRESH_MINUTES).toBe(720);
    expect(parseQueries(" a ,b,, a ")).toEqual(["a", "b"]);
  });

  it("never puts the key in errors or logs (HTTP 401, 429, bad JSON, all-invalid batch)", async () => {
    const logs = spyLogs();
    for (const r of [
      () => new Response("Invalid API key", { status: 401 }),
      () => new Response("Too many", { status: 429 }),
      () => new Response("<html>", { status: 200 }),
      () => json(JSON.stringify({ status: "OK", data: [{ job_id: "x" }] })),
      () => json(JSON.stringify({ status: "ERROR", data: [] })),
    ]) {
      respond = r;
      const err = await make().fetch().then(() => ({ message: "unexpected success" }) as Error, (e: unknown) => e as Error);
      expect(err).toBeInstanceOf(Error);
      expect(err.message).not.toContain(JSEARCH_KEY);
    }
    expect(logs()).not.toContain(JSEARCH_KEY);
  });
});

describe("SerpApi Google Jobs adapter (hand-built fixture from the documented format, not a live response)", () => {
  const make = (queries = ["software developer"]) => serpapiSource({ apiKey: SERPAPI_KEY, queries, location: "India" });
  beforeEach(() => {
    respond = () => json(fixture("serpapi-google-jobs.json"));
  });

  it("sends the documented params with a timeout", async () => {
    await make().fetch();
    const [rawUrl, init] = fetchMock.mock.calls[0]!;
    const url = new URL(String(rawUrl));
    expect(`${url.origin}${url.pathname}`).toBe("https://serpapi.com/search.json");
    expect(Object.fromEntries(url.searchParams)).toEqual({ engine: "google_jobs", q: "software developer", hl: "en", location: "India", api_key: SERPAPI_KEY });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it("normalises listings, uses the first apply option, and marks Google-link-only listings", async () => {
    const before = Date.now();
    const jobs = await make().fetch();
    expect(jobs).toHaveLength(2); // the item without a title is skipped
    const dev = jobs.find((j) => j.sourceJobId === "htid-pune-1")!;
    expect(dev).toMatchObject({
      source: "serpapi",
      title: "Software Developer",
      originalUrl: "https://in.linkedin.com/jobs/view/software-developer-at-initrode-555",
      applyUrl: "https://in.linkedin.com/jobs/view/software-developer-at-initrode-555",
      attribution: { name: "via LinkedIn on Google for Jobs (SerpApi)" },
      company: { name: "Initrode Technologies", logoUrl: "https://serpapi.com/searches/fixture/images/initrode.jpeg" },
      city: "Pune",
      country: "India",
      employmentType: "full_time",
      salary: { min: 50000, max: 70000, currency: "INR", period: "month", disclosed: true },
      experienceMin: 2,
      experienceMax: 4,
    });
    const age = before - dev.postedAt!.getTime();
    expect(age).toBeGreaterThanOrEqual(3 * 86_400_000 - 5_000);
    expect(age).toBeLessThan(3 * 86_400_000 + 5_000);

    const remote = jobs.find((j) => j.sourceJobId !== "htid-pune-1")!;
    expect(remote.sourceJobId).toMatch(/^[0-9a-f]{40}$/); // job_id wasn't base64 JSON: hashed
    expect(remote).toMatchObject({
      originalUrl: "https://www.google.com/search?ibp=htl;jobs&q=full+stack#htidocid=htid-remote-2",
      applyUrl: "https://www.google.com/search?ibp=htl;jobs&q=full+stack#htidocid=htid-remote-2",
      workMode: "remote",
      employmentType: "contract",
      city: null,
      country: null,
      salary: { disclosed: false }, // lakh notation is not guessed at
    });
    expect(remote.attribution.name).toBe("via Wellfound on Google for Jobs (SerpApi; Google listing link, no direct apply link)");
  });

  it("treats SerpApi's 'no results' body as an empty result, not a failure", async () => {
    respond = () => json(fixture("serpapi-empty.json"));
    await expect(make().fetch()).resolves.toEqual([]);
  });

  it("respects the quota: 24h refresh with the same hard floor", () => {
    expect(make()).toMatchObject({ id: "serpapi:india", refreshIntervalMinutes: SERPAPI_REFRESH_MINUTES, minIntervalMinutes: SERPAPI_REFRESH_MINUTES });
    expect(SERPAPI_REFRESH_MINUTES).toBe(1440);
  });

  it("never puts the key in errors or logs", async () => {
    const logs = spyLogs();
    for (const r of [
      () => new Response(JSON.stringify({ error: "Invalid API key." }), { status: 401 }),
      () => json(JSON.stringify({ error: `Invalid API key ${SERPAPI_KEY}.` })),
      () => new Response("<html>", { status: 200 }),
      () => json(JSON.stringify({ jobs_results: [{ title: "x" }] })),
    ]) {
      respond = r;
      const err = await make().fetch().then(() => ({ message: "unexpected success" }) as Error, (e: unknown) => e as Error);
      expect(err).toBeInstanceOf(Error);
      expect(err.message).not.toContain(SERPAPI_KEY);
    }
    fetchMock.mockRejectedValueOnce(new Error(`connect ECONNREFUSED for ${SERPAPI_KEY}`));
    const err = await make().fetch().then(() => ({ message: "unexpected success" }) as Error, (e: unknown) => e as Error);
    expect(err.message).not.toContain(SERPAPI_KEY);
    expect(logs()).not.toContain(SERPAPI_KEY);
  });

  it("converts relative ages and parses salaries conservatively", () => {
    const now = new Date("2026-12-16T12:00:00Z");
    expect(relativeToDate("21 hours ago", now)).toEqual(new Date("2026-12-15T15:00:00Z"));
    expect(relativeToDate("an hour ago", now)).toEqual(new Date("2026-12-16T11:00:00Z"));
    expect(relativeToDate("2 weeks ago", now)).toEqual(new Date("2026-12-02T12:00:00Z"));
    expect(relativeToDate("Just posted", now)).toEqual(now);
    expect(relativeToDate("Full-time", now)).toBeNull();
    expect(parseGoogleSalary("$80K–$100K a year")).toMatchObject({ min: 80000, max: 100000, currency: "USD", period: "year" });
    expect(parseGoogleSalary("$25–$30 an hour")).toMatchObject({ min: 25, max: 30, period: "hour" });
    expect(parseGoogleSalary("₹12 LPA")).toBeUndefined();
    expect(parseGoogleSalary("Competitive")).toBeUndefined();
    expect(stableJobId(Buffer.from(JSON.stringify({ htidocid: "abc" })).toString("base64"))).toBe("abc");
  });
});

describe("registration", () => {
  const saved = { ...env };
  afterEach(() => Object.assign(env, saved));

  it("is not built without a key and reports what it needs", () => {
    env.JSEARCH_API_KEY = "";
    env.SERPAPI_KEY = "";
    expect(buildSources().some((s) => s.source === "jsearch" || s.source === "serpapi")).toBe(false);
    expect(sourceCatalog().find((s) => s.id === "jsearch")).toMatchObject({ configured: false, needs: "JSEARCH_API_KEY", feeds: 0 });
    expect(sourceCatalog().find((s) => s.id === "serpapi")).toMatchObject({ configured: false, needs: "SERPAPI_KEY", feeds: 0 });
  });

  it("is built with a key, from the configured queries", async () => {
    env.JSEARCH_API_KEY = JSEARCH_KEY;
    env.SERPAPI_KEY = SERPAPI_KEY;
    const ids = buildSources().map((s) => s.id);
    expect(ids).toContain("jsearch:in");
    expect(ids).toContain("serpapi:india");
    expect(sourceCatalog().find((s) => s.id === "jsearch")).toMatchObject({ configured: true, needs: null, feeds: 1 });
    // Default queries: 3 JSearch requests and 2 SerpApi searches per run.
    respond = (u) => json(fixture(u.hostname === "serpapi.com" ? "serpapi-empty.json" : "jsearch-search.json"));
    for (const s of buildSources().filter((s) => s.source === "jsearch" || s.source === "serpapi")) await s.fetch();
    const hosts = fetchMock.mock.calls.map(([u]) => new URL(String(u)).hostname);
    expect(hosts.filter((h) => h === "jsearch.p.rapidapi.com")).toHaveLength(3);
    expect(hosts.filter((h) => h === "serpapi.com")).toHaveLength(2);
  });
});
