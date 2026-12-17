import { describe, expect, it } from "vitest";
import { ROLE_PROFILES } from "../../data/career/roleProfiles.js";
import {
  bestFitRoles,
  coverage,
  evaluateRole,
  experienceFit,
  fitScore,
  listingRequirements,
  matchRequirement,
  MIN_LISTINGS,
  parseRequirement,
  resolveRole,
  type CandidateEvidence,
  type ListingText,
} from "../../services/career/position.js";
import { mockSummary, sanitizeSummary } from "../../services/career/position.service.js";

const ev = (over: Partial<CandidateEvidence> = {}): CandidateEvidence => ({
  profileSkills: [],
  projectsText: "",
  resumeText: "",
  experienceYears: null,
  ...over,
});

const frontendDev = ev({
  profileSkills: ["JavaScript", "TypeScript", "React", "CSS", "HTML"],
  projectsText: "Portfolio site\nBuilt with Next.js and Tailwind",
  resumeText: "Worked with REST APIs on responsive layouts. Used git daily.",
  experienceYears: 1,
});

const listing = (title: string, skills: string[]): ListingText => ({ title, skills, description: "" });

describe("role profiles", () => {
  it("has ~25 roles with unique ids and core skills", () => {
    expect(ROLE_PROFILES.length).toBeGreaterThanOrEqual(24);
    expect(new Set(ROLE_PROFILES.map((r) => r.id)).size).toBe(ROLE_PROFILES.length);
    for (const r of ROLE_PROFILES) {
      expect(r.core.length).toBeGreaterThan(3);
      expect(r.experience.min).toBeLessThanOrEqual(r.experience.max);
    }
  });

  it("resolves free-text roles, preferring specific roles over the generic SDE", () => {
    expect(resolveRole("Senior React Developer")?.id).toBe("frontend-developer");
    expect(resolveRole("Frontend Software Engineer")?.id).toBe("frontend-developer");
    expect(resolveRole("software engineer")?.id).toBe("software-engineer");
    expect(resolveRole("SDET")?.id).toBe("qa-sdet");
    expect(resolveRole("Data Analyst")?.id).toBe("data-analyst");
    expect(resolveRole("aquarium keeper")).toBeNull(); // "qa" inside a word doesn't count
    expect(resolveRole("Underwater basket weaver")).toBeNull();
  });
});

describe("coverage math", () => {
  it("coverage percent and alternatives", () => {
    expect(coverage(3, 8)).toEqual({ matched: 3, total: 8, percent: 38 });
    expect(coverage(0, 0).percent).toBe(0);
    const req = parseRequirement("React|Angular|Vue");
    expect(req.label).toBe("React / Angular / Vue");
    expect(matchRequirement(req, ev({ resumeText: "Built SPAs in vue.js" }))).toEqual({ matchedAs: "Vue", source: "resume" });
    expect(matchRequirement(parseRequirement("Java"), ev({ profileSkills: ["JavaScript"] }))).toBeNull();
  });

  it("prefers profile evidence over projects over resume", () => {
    const req = parseRequirement("Docker");
    expect(matchRequirement(req, ev({ profileSkills: ["Docker"], resumeText: "docker" }))?.source).toBe("profile");
    expect(matchRequirement(req, ev({ projectsText: "docker compose", resumeText: "docker" }))?.source).toBe("projects");
  });

  it("experience band fit", () => {
    expect(experienceFit(null, { min: 0, max: 3 }).status).toBe("unknown");
    expect(experienceFit(2, { min: 0, max: 3 })).toMatchObject({ status: "within", score: 100 });
    expect(experienceFit(0, { min: 2, max: 8 })).toMatchObject({ status: "below", score: 30 });
    expect(experienceFit(10, { min: 2, max: 8 })).toMatchObject({ status: "above", score: 100 });
  });

  it("weighted fit, with unknown experience left out rather than guessed", () => {
    expect(fitScore(100, 100, 100)).toBe(100);
    expect(fitScore(50, 0, 100)).toBe(Math.round(0.65 * 50 + 0.15 * 100)); // 48
    expect(fitScore(50, 0, null)).toBe(Math.round((0.65 * 50) / 0.85)); // 38
  });

  it("scores a known role with evidence and gaps", () => {
    const f = evaluateRole("Frontend Developer", frontendDev);
    expect(f).toMatchObject({ known: true, roleId: "frontend-developer", requirementsFrom: "role_profile", market: null });
    expect(f.core).toEqual({ matched: 8, total: 8, percent: 100 });
    expect(f.evidence.find((e) => e.skill === "Next.js")).toMatchObject({ source: "projects", kind: "nice" });
    expect(f.evidence.find((e) => e.skill === "Git")).toMatchObject({ source: "resume" });
    expect(f.experience.status).toBe("within");
    expect(f.gaps.every((g) => g.kind === "nice" && g.demand === null)).toBe(true);
    expect(f.fit).toBe(fitScore(100, f.niceToHave.percent, 100));
  });

  it("ranks gaps by demand in real listings once there are enough", () => {
    const listings = Array.from({ length: MIN_LISTINGS }, (_, i) =>
      listing("Frontend Developer", i < 15 ? ["React", "Accessibility"] : ["React", "Redux", "Jest"]),
    );
    const f = evaluateRole("Frontend Developer", ev({ profileSkills: ["React"] }), listings);
    expect(f.market?.listingCount).toBe(MIN_LISTINGS);
    expect(f.market?.topSkills[0]).toMatchObject({ skill: "React", share: 100, youHave: true });
    expect(f.gaps[0]).toMatchObject({ skill: "Accessibility", demand: 75 });
    const nineteen = evaluateRole("Frontend Developer", ev(), listings.slice(1));
    expect(nineteen.market).toBeNull();
  });

  it("an unknown role: from listings when there are enough, otherwise no fit", () => {
    expect(evaluateRole("Underwater basket weaver", frontendDev)).toMatchObject({ known: false, fit: null, evidence: [] });
    const listings = Array.from({ length: MIN_LISTINGS }, () => listing("Shopify Developer", ["JavaScript", "CSS", "GraphQL"]));
    const f = evaluateRole("Shopify Developer", frontendDev, listings);
    expect(f).toMatchObject({ known: true, requirementsFrom: "listings", roleId: null });
    expect(f.core.total).toBe(3);
    expect(f.gaps.map((g) => g.skill)).toEqual(["GraphQL"]);
    expect(listingRequirements("x", listings.slice(1))).toBeNull();
  });

  it("best-fit roles: highest fit first, ties broken by core coverage then title", () => {
    const best = bestFitRoles(frontendDev, 25);
    expect(best[0]!.roleId).toBe("frontend-developer");
    for (let i = 1; i < best.length; i++) {
      const [a, b] = [best[i - 1]!, best[i]!];
      expect(a.fit > b.fit || (a.fit === b.fit && (a.corePercent > b.corePercent || (a.corePercent === b.corePercent && a.title.localeCompare(b.title) <= 0)))).toBe(true);
    }
    const empty = bestFitRoles(ev(), 25);
    expect(empty.every((b) => b.fit === 0)).toBe(true);
    expect(empty.map((b) => b.title)).toEqual([...empty.map((b) => b.title)].sort((a, b) => a.localeCompare(b)));
  });
});

describe("summary guards", () => {
  const fits = [evaluateRole("Frontend Developer", frontendDev)];
  const best = bestFitRoles(frontendDev);
  const fallback = mockSummary(fits, best, frontendDev);

  it("mock summary is built only from the fit data", () => {
    expect(fallback.summary).toMatch(/Frontend Developer/);
    expect(fallback.summary).not.toMatch(/chance|probability|other candidates/i);
  });

  it("drops sentences that invent skills or talk about hiring odds", () => {
    const out = sanitizeSummary(
      {
        summary: "You match React and TypeScript well. You also know Kubernetes deeply. You have a 90% chance of getting hired.",
        strengths: ["React, from your profile", "Rust expert"],
        nextSteps: ["Learn Accessibility", "Learn Terraform"],
      },
      fallback,
      fits,
    );
    expect(out.summary).toBe("You match React and TypeScript well.");
    expect(out.strengths).toEqual(["React, from your profile"]);
    expect(out.nextSteps).toEqual(["Learn Accessibility"]);
  });

  it("falls back when nothing survives", () => {
    const out = sanitizeSummary({ summary: "You know Kubernetes.", strengths: [], nextSteps: [] }, fallback, fits);
    expect(out.summary).toBe(fallback.summary);
  });

  it("explains an empty profile instead of guessing", () => {
    const s = mockSummary([evaluateRole("Frontend Developer", ev())], bestFitRoles(ev()), ev());
    expect(s.summary).toMatch(/couldn't find any skills/);
  });
});
