import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { Types } from "mongoose";
import { connectDB, disconnectDB } from "../config/db.js";
import { platformsRouter } from "../routes/platforms.routes.js";
import { errorHandler } from "../middleware/errorHandler.js";
import { AUTH_COOKIE, signToken } from "../services/auth.service.js";
import { ProfileModel } from "../models/Profile.js";
import { COMPANY_BOARDS } from "../data/jobSources.js";
import {
  APPLY_PLATFORMS,
  buildSearchLink,
  companyCareerPlatforms,
  filterPlatforms,
  slugify,
  type PlatformSearch,
} from "../data/applyPlatforms.js";

describe("platform link building", () => {
  const linkedin = APPLY_PLATFORMS.find((p) => p.id === "linkedin")!.search;
  const naukri = APPLY_PLATFORMS.find((p) => p.id === "naukri")!.search;

  it("slugifies roles and places", () => {
    expect(slugify("React / Node.js Developer")).toBe("react-node-js-developer");
    expect(slugify("  São Paulo ")).toBe("sao-paulo");
    expect(slugify("C++ & C#")).toBe("c-c");
    expect(slugify("!!!")).toBe("");
  });

  it("URL-encodes query-string patterns", () => {
    const link = buildSearchLink(linkedin, "C++ Developer & Tester", "New Delhi");
    expect(link.url).toBe("https://www.linkedin.com/jobs/search?keywords=C%2B%2B%20Developer%20%26%20Tester&location=New%20Delhi");
    expect(link).toMatchObject({ usesRole: true, usesLocation: true });
    // The encoded value can't break out of its parameter.
    expect(new URL(link.url).searchParams.get("keywords")).toBe("C++ Developer & Tester");
  });

  it("fills path patterns with slugs and query patterns with encoded values", () => {
    expect(buildSearchLink(naukri, "Data Analyst", "Bengaluru").url).toBe(
      "https://www.naukri.com/data-analyst-jobs-in-bengaluru?k=Data%20Analyst&l=Bengaluru",
    );
  });

  it("uses the no-location variant when there is no location", () => {
    expect(buildSearchLink(naukri, "Data Analyst", "  ").url).toBe("https://www.naukri.com/data-analyst-jobs?k=Data%20Analyst");
    expect(buildSearchLink(linkedin, "QA", "").url).toBe("https://www.linkedin.com/jobs/search?keywords=QA");
  });

  it("falls back to the home page without a role, and never leaves tokens in a URL", () => {
    expect(buildSearchLink(linkedin, "", "Pune")).toEqual({ url: "https://www.linkedin.com/jobs/", usesRole: false, usesLocation: false });
    const noLocTemplate: PlatformSearch = { url: "https://x.example/{locationSlug}/{roleSlug}", homeUrl: "https://x.example/" };
    expect(buildSearchLink(noLocTemplate, "Dev", "").url).toBe("https://x.example/");
    for (const p of APPLY_PLATFORMS) {
      for (const [r, l] of [["Frontend Developer", "Mumbai"], ["Frontend Developer", ""], ["", ""]] as const) {
        const { url } = buildSearchLink(p.search, r, l);
        expect(url, p.id).not.toMatch(/[{}]/);
        expect(url.startsWith("https://"), p.id).toBe(true);
      }
    }
  });

  it("reports when a site's link can't carry the location", () => {
    const hirist = APPLY_PLATFORMS.find((p) => p.id === "hirist")!.search;
    expect(buildSearchLink(hirist, "Java Developer", "Pune")).toEqual({ url: "https://www.hirist.com/search/java-developer", usesRole: true, usesLocation: false });
  });

  it("has unique ids, https links, descriptions and how-to-apply steps for every platform", () => {
    const all = [...APPLY_PLATFORMS, ...companyCareerPlatforms(COMPANY_BOARDS)];
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
    for (const p of all) {
      expect(p.description.length, p.id).toBeGreaterThan(20);
      expect(p.howToApply.length, p.id).toBeGreaterThan(0);
      expect(p.search.homeUrl.startsWith("https://"), p.id).toBe(true);
    }
    for (const id of ["linkedin", "naukri", "indeed-in", "indeed", "foundit", "cutshort", "instahyre", "wellfound", "hirist", "internshala", "unstop", "glassdoor", "remotive", "weworkremotely", "yc-work-at-a-startup", "arbeitnow", "ncs", "upsc", "ssc", "ibps"]) {
      expect(APPLY_PLATFORMS.some((p) => p.id === id), id).toBe(true);
    }
  });

  it("builds company career pages from the job sources", () => {
    const pages = companyCareerPlatforms(COMPANY_BOARDS);
    expect(pages).toHaveLength(COMPANY_BOARDS.length);
    expect(pages.find((p) => p.name === "Stripe")?.search.url).toBe("https://job-boards.greenhouse.io/stripe");
    expect(pages.find((p) => p.name === "Paytm")).toMatchObject({ regions: ["india", "global"], search: { url: "https://jobs.lever.co/paytm" } });
    expect(pages.every((p) => p.categories.includes("company"))).toBe(true);
  });

  it("filters by category, experience and region (any-of within a filter, all filters together)", () => {
    const gov = filterPlatforms(APPLY_PLATFORMS, { categories: ["government"] });
    expect(gov.map((p) => p.id)).toEqual(expect.arrayContaining(["ncs", "upsc", "ssc", "ibps"]));
    expect(gov.every((p) => p.categories.includes("government"))).toBe(true);

    const studentsIndia = filterPlatforms(APPLY_PLATFORMS, { experienceLevels: ["student"], regions: ["india"] });
    expect(studentsIndia.map((p) => p.id)).toEqual(expect.arrayContaining(["internshala", "unstop"]));
    expect(studentsIndia.every((p) => p.experienceLevels.includes("student") && p.regions.includes("india"))).toBe(true);

    const remoteOrStartup = filterPlatforms(APPLY_PLATFORMS, { categories: ["remote", "startup"] });
    expect(remoteOrStartup.map((p) => p.id)).toEqual(expect.arrayContaining(["remotive", "wellfound"]));
    expect(filterPlatforms(APPLY_PLATFORMS, {})).toHaveLength(APPLY_PLATFORMS.length);
  });
});

/* ─── API ──────────────────────────────────────────────────────────────────────── */

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/platforms", platformsRouter);
app.use(errorHandler);

const alice = new Types.ObjectId().toString(); // has a profile
const bob = new Types.ObjectId().toString(); // has none
const as = (id: string) => ({ Cookie: `${AUTH_COOKIE}=${signToken(id)}` });

beforeAll(async () => {
  await connectDB();
  await ProfileModel.create({
    userId: alice,
    personal: { fullName: "Alice", preferredLocations: ["", "Navi Mumbai"], city: "Pune" },
    professional: { currentTitle: "Analyst" },
    preferences: { targetRoles: ["Data Analyst & BI"] },
  });
});
afterAll(disconnectDB);

type P = { id: string; searchUrl: string; categories: string[]; regions: string[]; experienceLevels: string[]; logoUrl: string };

describe("GET /api/platforms", () => {
  it("requires login", async () => {
    expect((await request(app).get("/api/platforms")).status).toBe(401);
  });

  it("prefills links from the profile's first target role and preferred location", async () => {
    const res = await request(app).get("/api/platforms").set(as(alice));
    expect(res.status).toBe(200);
    expect(res.body.query).toMatchObject({ role: "Data Analyst & BI", roleSource: "profile", location: "Navi Mumbai", locationSource: "profile" });
    const li = res.body.platforms.find((p: P) => p.id === "linkedin");
    expect(li.searchUrl).toBe("https://www.linkedin.com/jobs/search?keywords=Data%20Analyst%20%26%20BI&location=Navi%20Mumbai");
    expect(li.logoUrl).toBe("https://www.google.com/s2/favicons?domain=linkedin.com&sz=128");
    expect(res.body.platforms.some((p: P) => p.categories.includes("company"))).toBe(true);
    expect(res.body.total).toBe(res.body.platforms.length);
  });

  it("lets ?role= and ?location= override the profile (empty clears)", async () => {
    const res = await request(app).get("/api/platforms").query({ role: "SRE", location: "" }).set(as(alice));
    expect(res.body.query).toMatchObject({ role: "SRE", roleSource: "query", location: "", locationSource: "query", profileRole: "Data Analyst & BI" });
    expect(res.body.platforms.find((p: P) => p.id === "naukri").searchUrl).toBe("https://www.naukri.com/sre-jobs?k=SRE");
  });

  it("works without a profile (home pages, no prefill)", async () => {
    const res = await request(app).get("/api/platforms").set(as(bob));
    expect(res.status).toBe(200);
    expect(res.body.query).toMatchObject({ role: "", roleSource: "none", location: "", locationSource: "none" });
    expect(res.body.platforms.find((p: P) => p.id === "linkedin").searchUrl).toBe("https://www.linkedin.com/jobs/");
  });

  it("filters by category, experience level and region (comma lists allowed)", async () => {
    const res = await request(app).get("/api/platforms").query({ category: "government", region: "india" }).set(as(bob));
    expect(res.body.platforms.length).toBeGreaterThanOrEqual(4);
    expect(res.body.platforms.every((p: P) => p.categories.includes("government") && p.regions.includes("india"))).toBe(true);

    const multi = await request(app).get("/api/platforms").query({ category: "internship,remote", experience: "student" }).set(as(bob));
    expect(multi.body.platforms.length).toBeGreaterThan(0);
    expect(
      multi.body.platforms.every(
        (p: P) => (p.categories.includes("internship") || p.categories.includes("remote")) && p.experienceLevels.includes("student"),
      ),
    ).toBe(true);
  });

  it("rejects unknown filter values", async () => {
    const res = await request(app).get("/api/platforms").query({ category: "crypto" }).set(as(bob));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
});
