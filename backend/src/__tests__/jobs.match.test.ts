import { describe, expect, it } from "vitest";
import { EMPTY_PROFILE, MATCH_WEIGHTS, matchJob, type MatchableJob, type MatchProfile } from "../services/jobs/match.js";
import { NO_SALARY } from "../services/jobs/normalize.js";

const job: MatchableJob = {
  title: "Senior Backend Engineer",
  skills: ["Node.js", "MongoDB", "Docker", "AWS"],
  location: "Bengaluru, Karnataka, India",
  city: "Bengaluru",
  country: "India",
  workMode: "hybrid",
  employmentType: "full_time",
  experienceMin: 3,
  experienceMax: 6,
  salary: { min: 1_800_000, max: 2_800_000, currency: "INR", period: "year", disclosed: true, annualMin: 1_800_000, annualMax: 2_800_000 },
};

const profile: MatchProfile = {
  skills: ["node.js", "MongoDB", "React"],
  targetRoles: ["Backend Developer"],
  totalExperienceYears: 4,
  preferredLocations: ["Bengaluru"],
  workModes: ["hybrid", "remote"],
  jobTypes: ["full_time"],
  salaryMin: 2_000_000,
  salaryCurrency: "INR",
};

describe("matchJob", () => {
  it("weights add up to 100", () => {
    expect(Object.values(MATCH_WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it("scores every dimension with a reason, and is deterministic", () => {
    const r = matchJob(job, profile);
    expect(r.skills).toMatchObject({ score: 50, matched: ["Node.js", "MongoDB"], missing: ["Docker", "AWS"] });
    expect(r.experience).toMatchObject({ score: 100, reason: expect.stringContaining("3–6 years") });
    expect(r.role.score).toBe(80); // both Backend
    expect(r.location.score).toBe(100);
    expect(r.workMode.score).toBe(100);
    expect(r.jobType.score).toBe(100);
    expect(r.salary.score).toBe(100);
    expect(r.excluded).toEqual([]);
    // 50*40 + 100*20 + 80*10 + 100*10 + 100*10 + 100*5 + 100*5 = 7800 / 100
    expect(r.overall).toBe(78);
    expect(r.recommendation).toMatch(/^Strong match/);
    expect(matchJob(job, profile)).toEqual(r);
  });

  it("excludes dimensions without data instead of guessing, and rescales the rest", () => {
    const sparse: MatchableJob = { ...job, experienceMin: null, experienceMax: null, salary: NO_SALARY, workMode: "unknown" };
    const r = matchJob(sparse, profile);
    expect(r.experience).toMatchObject({ score: null, reason: expect.stringMatching(/doesn't state/) });
    expect(r.salary).toMatchObject({ score: null, reason: expect.stringMatching(/doesn't disclose/) });
    expect(r.workMode.score).toBeNull();
    expect(r.excluded.map((e) => e.dimension)).toEqual(["experience", "salary", "workMode"]);
    // (50*40 + 80*10 + 100*10 + 100*5) / (40+10+10+5) = 4300 / 65
    expect(r.overall).toBe(Math.round(4300 / 65));
  });

  it("never converts currencies", () => {
    const r = matchJob({ ...job, salary: { ...job.salary, currency: "USD" } }, profile);
    expect(r.salary).toMatchObject({ score: null, reason: expect.stringMatching(/don't convert/) });
  });

  it("experience gaps and over-qualification", () => {
    expect(matchJob(job, { ...profile, totalExperienceYears: 1 }).experience.score).toBe(50);
    expect(matchJob(job, { ...profile, totalExperienceYears: 12 }).experience.score).toBe(70);
  });

  it("remote listings match candidates open to remote, wherever they are", () => {
    const r = matchJob({ ...job, workMode: "remote", location: "Remote (Worldwide)", city: null, country: null }, { ...profile, preferredLocations: ["Pune"] });
    expect(r.location).toMatchObject({ score: 100, reason: expect.stringMatching(/Remote/) });
  });

  it("gives a null overall with an honest recommendation when nothing is known", () => {
    const r = matchJob(job, EMPTY_PROFILE);
    expect(r.overall).toBeNull();
    expect(r.excluded).toHaveLength(7);
    expect(r.recommendation).toMatch(/Not enough information/);
  });

  it("skills-only profile (from a resume analysis) scores on skills and role only", () => {
    const r = matchJob(job, { ...EMPTY_PROFILE, skills: ["Node.js", "MongoDB", "Docker", "AWS"], targetRoles: ["Frontend Engineer"] });
    expect(r.skills.score).toBe(100);
    expect(r.role.score).toBeLessThan(80);
    expect(r.excluded.map((e) => e.dimension)).toEqual(["experience", "location", "salary", "workMode", "jobType"]);
  });
});

describe("matchJob: relevance gate (regression: irrelevant remote jobs ranked as Strong fit)", () => {
  const fullStack: MatchProfile = {
    ...EMPTY_PROFILE,
    skills: ["React", "TypeScript", "Node.js", "MongoDB"],
    targetRoles: ["Full Stack Developer"],
    preferredLocations: ["Bengaluru"],
    workModes: ["remote"],
    jobTypes: ["full_time"],
  };
  const seoRole: MatchableJob = {
    ...job,
    title: "Senior SEO Specialist",
    skills: [], // the listing names no tech skills, so the skills dimension is excluded
    location: "Berlin (remote)",
    city: null,
    country: "Germany",
    workMode: "remote",
    experienceMin: null,
    experienceMax: null,
    salary: NO_SALARY,
  };

  it("caps a job that fits practically but isn't relevant", () => {
    const r = matchJob(seoRole, fullStack);
    expect(r.role.score).toBe(0);
    expect(r.relevance).toMatchObject({ score: 0, capped: true });
    expect(r.overall).toBe(25);
    expect(r.recommendation).toMatch(/^Low relevance/);
  });

  it("doesn't cap a relevant job", () => {
    const r = matchJob({ ...seoRole, title: "Full Stack Engineer", skills: ["React", "Node.js"] }, fullStack);
    expect(r.relevance.capped).toBe(false);
    expect(r.overall).toBeGreaterThanOrEqual(75);
  });

  it("gives no score when relevance can't be judged at all", () => {
    const r = matchJob(seoRole, { ...fullStack, skills: [], targetRoles: [] });
    expect(r.overall).toBeNull();
    expect(r.relevance.score).toBeNull();
    expect(r.recommendation).toMatch(/Can't tell if this role is relevant/);
  });
});
