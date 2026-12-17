import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CompanyBoard } from "../data/jobSources.js";
import { greenhouseSource } from "../services/jobs/sources/greenhouse.js";
import { leverSource } from "../services/jobs/sources/lever.js";
import { ashbySource } from "../services/jobs/sources/ashby.js";
import { remotiveSource } from "../services/jobs/sources/remotive.js";
import { arbeitnowSource } from "../services/jobs/sources/arbeitnow.js";
import { buildSources, sourceCatalog } from "../services/jobs/sources/index.js";
import { fetchJson } from "../services/jobs/http.js";

/**
 * Adapters against trimmed, recorded responses from the real APIs (Dec 2026), each with one
 * deliberately broken item appended. No network: fetch is mocked.
 */
const fixture = (name: string) => readFileSync(fileURLToPath(new URL(`./fixtures/jobs/${name}`, import.meta.url)), "utf8");
const FIXTURE_BY_HOST: Record<string, string> = {
  "boards-api.greenhouse.io": "greenhouse-stripe.json",
  "api.lever.co": "lever-palantir.json",
  "api.ashbyhq.com": "ashby-ramp.json",
  "remotive.com": "remotive.json",
  "www.arbeitnow.com": "arbeitnow.json",
};

const fetchMock = vi.fn(async (url: string | URL, _init?: RequestInit) => {
  const name = FIXTURE_BY_HOST[new URL(String(url)).hostname];
  if (!name) return new Response("not found", { status: 404 });
  return new Response(fixture(name), { status: 200, headers: { "Content-Type": "application/json" } });
});

beforeEach(() => {
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const board = (provider: CompanyBoard["provider"], token: string, name: string, domain: string): CompanyBoard => ({ provider, token, name, domain, industry: "" });

function expectSafeText(text: string) {
  expect(text).not.toMatch(/<\/?[a-z][^>]*>/i);
  expect(text).not.toMatch(/&(lt|gt|amp|nbsp);/);
}

describe("job source adapters (recorded fixtures)", () => {
  it("every request carries an AbortSignal timeout", async () => {
    await greenhouseSource(board("greenhouse", "stripe", "Stripe", "stripe.com")).fetch();
    const init = fetchMock.mock.calls[0]![1];
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it("Greenhouse: validates items, skips the invalid one, sanitises HTML, infers conservatively", async () => {
    const jobs = await greenhouseSource(board("greenhouse", "stripe", "Stripe", "stripe.com")).fetch();
    expect(fetchMock.mock.calls[0]![0]).toBe("https://boards-api.greenhouse.io/v1/boards/stripe/jobs?content=true");
    expect(jobs).toHaveLength(3);
    const ai = jobs.find((j) => j.sourceJobId === "8144196")!;
    expect(ai).toMatchObject({
      source: "greenhouse",
      title: "AI Engineer",
      originalUrl: "https://stripe.com/jobs/search?gh_jid=8144196",
      applyUrl: "https://stripe.com/jobs/search?gh_jid=8144196",
      company: { name: "Stripe", domain: "stripe.com", logoUrl: "https://www.google.com/s2/favicons?domain=stripe.com&sz=128" },
      city: "Chicago",
      country: "United States",
      workMode: "unknown", // the listing doesn't say
      category: "Software",
      salary: { disclosed: false },
      experienceMin: null,
    });
    expect(ai.postedAt).toEqual(new Date("2026-10-07T15:39:36.000Z"));
    // "Dublin or Germany (Berlin or Remote)" is a choice of places, not one mode or city.
    expect(jobs.find((j) => j.sourceJobId === "8201690")).toMatchObject({ workMode: "unknown", city: null, country: null });
    for (const j of jobs) expectSafeText(j.description);
  });

  it("Lever: structured workplace type, country and commitment", async () => {
    const jobs = await leverSource(board("lever", "palantir", "Palantir", "palantir.com")).fetch();
    expect(jobs).toHaveLength(3);
    expect(jobs[0]).toMatchObject({
      source: "lever",
      title: "Backend Software Engineer - Application Development",
      city: "London",
      country: "United Kingdom",
      workMode: "hybrid",
      employmentType: "full_time",
      category: "Backend",
      applyUrl: expect.stringMatching(/^https:\/\/jobs\.lever\.co\/palantir\/.+\/apply$/),
    });
    expect(jobs[0]!.skills).toEqual(expect.arrayContaining(["Python", "Java", "Docker", "Kubernetes"]));
    expect(jobs[2]).toMatchObject({ workMode: "onsite", category: "Other" });
    for (const j of jobs) expectSafeText(j.description);
  });

  it("Ashby: disclosed base salary only, structured workplace type wins over isRemote", async () => {
    const jobs = await ashbySource(board("ashby", "ramp", "Ramp", "ramp.com")).fetch();
    expect(jobs).toHaveLength(3);
    expect(jobs[0]).toMatchObject({
      title: "Software Engineer, Security, Cloud",
      workMode: "hybrid",
      employmentType: "full_time",
      city: "New York",
      country: "United States",
      salary: { min: 211400, max: 290600, currency: "USD", period: "year", disclosed: true },
    });
    expect(jobs[2]).toMatchObject({ workMode: "onsite", country: "Canada", salary: { currency: "CAD", disclosed: true } });
  });

  it("Remotive: remote, attributed to Remotive with a link back, salary text parsed", async () => {
    const jobs = await remotiveSource().fetch();
    expect(jobs).toHaveLength(3);
    for (const j of jobs) {
      expect(j.workMode).toBe("remote");
      expect(j.attribution.name).toBe("Remotive");
      expect(j.applyUrl).toMatch(/^https:\/\/remotive\.com\//);
      expectSafeText(j.description);
    }
    expect(jobs[0]).toMatchObject({ salary: { min: 170000, max: 200000, currency: "USD", period: "year", disclosed: true }, category: "Full Stack" });
    expect(jobs[2]).toMatchObject({ employmentType: "contract", salary: { min: 3500, max: 5000, period: "month" } });
    expect(remotiveSource().minIntervalMinutes).toBe(360);
  });

  it("Arbeitnow: remote only when stated; German contract types understood", async () => {
    const jobs = await arbeitnowSource(1).fetch();
    expect(jobs).toHaveLength(3);
    expect(jobs[0]).toMatchObject({ workMode: "remote", employmentType: "full_time", city: "Berlin", country: "Germany", attribution: { name: "Arbeitnow" } });
    expect(jobs[1]!.employmentType).toBe("temporary");
    expect(jobs[2]).toMatchObject({ workMode: "unknown", city: "Munich", country: "Germany" });
  });

  it("a response where every item is invalid fails the run instead of returning nothing", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ jobs: [{ id: "x" }, { nope: true }] }), { status: 200 }));
    await expect(greenhouseSource(board("greenhouse", "stripe", "Stripe", "stripe.com")).fetch()).rejects.toThrow(/failed validation/);
  });

  it("HTTP errors and timeouts become clear errors", async () => {
    fetchMock.mockResolvedValueOnce(new Response("nope", { status: 503 }));
    await expect(fetchJson("https://api.lever.co/v0/postings/x?mode=json")).rejects.toThrow(/HTTP 503/);
    fetchMock.mockRejectedValueOnce(Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" }));
    await expect(fetchJson("https://api.lever.co/v0/postings/x?mode=json", { timeoutMs: 5 })).rejects.toThrow(/timed out after 5ms/);
  });

  it("Adzuna is skipped gracefully when its keys are not set", () => {
    expect(buildSources().some((s) => s.source === "adzuna")).toBe(false);
    expect(sourceCatalog().find((s) => s.id === "adzuna")).toMatchObject({ configured: false, needs: "ADZUNA_APP_ID and ADZUNA_APP_KEY" });
    expect(buildSources().length).toBeGreaterThanOrEqual(30);
  });
});
