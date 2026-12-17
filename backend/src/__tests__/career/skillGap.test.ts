import { describe, expect, it } from "vitest";
import { analysesImprovedBy, rankSkillGaps, recencyWeight } from "../../services/career/skillGap.js";
import { isTrustedUrl, knownSkill, resourcesFor } from "../../services/career/resources.js";
import { mockRoadmap, normalisePlan } from "../../services/career/roadmap.service.js";

const now = new Date("2026-12-01T00:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);

const analyses = [
  { id: "a1", jobTitle: "Backend", createdAt: daysAgo(1), missingKeywords: ["Docker", "AWS"] },
  { id: "a2", jobTitle: "Full stack", createdAt: daysAgo(2), missingKeywords: ["docker", "GraphQL", "Docker"] },
  { id: "a3", jobTitle: "Old job", createdAt: daysAgo(400), missingKeywords: ["Java"] },
  { id: "a4", jobTitle: "Old job 2", createdAt: daysAgo(380), missingKeywords: ["Java"] },
  { id: "a5", jobTitle: "Old job 3", createdAt: daysAgo(390), missingKeywords: ["Java"] },
];

describe("rankSkillGaps", () => {
  it("ranks by frequency × recency and merges case variants", () => {
    const gaps = rankSkillGaps({ analyses, now });
    expect(gaps[0]).toMatchObject({ name: "Docker", frequency: 2 });
    expect(gaps[0]!.analyses.map((a) => a.id)).toEqual(["a1", "a2"]);
    // Java is missing 3 times, but a year ago: it ranks below recent single gaps
    const names = gaps.map((g) => g.name);
    expect(names.indexOf("Java")).toBeGreaterThan(names.indexOf("AWS"));
    expect(gaps.find((g) => g.name === "Java")!.frequency).toBe(3);
  });

  it("excludes learned skills (case-insensitive)", () => {
    const gaps = rankSkillGaps({ analyses, learned: ["DOCKER"], now });
    expect(gaps.some((g) => g.name.toLowerCase() === "docker")).toBe(false);
  });

  it("counts pasted target JDs as fresh occurrences", () => {
    const gaps = rankSkillGaps({ analyses: [], targetKeywords: [["Kubernetes", "Go"], ["Kubernetes"]], now });
    expect(gaps[0]).toMatchObject({ name: "Kubernetes", frequency: 2, score: 2 });
  });

  it("halves the weight every 30 days", () => {
    expect(recencyWeight(now, now)).toBe(1);
    expect(recencyWeight(daysAgo(30), now)).toBeCloseTo(0.5);
  });

  it("finds analyses a learned skill would improve", () => {
    expect(analysesImprovedBy("docker", analyses).map((a) => a.id)).toEqual(["a1", "a2"]);
  });
});

describe("roadmap resources and plan", () => {
  it("has curated official docs for common skills, with search fallbacks", () => {
    expect(knownSkill("React")).toBe(true);
    expect(knownSkill("k8s")).toBe(true);
    expect(resourcesFor("React")[0]!.url).toBe("https://react.dev/learn");
    expect(resourcesFor("Elixir").every((r) => isTrustedUrl(r.url))).toBe(true);
  });

  it("builds sequential weeks sized to the hours available", () => {
    const plan = normalisePlan({ skills: ["Docker", "GraphQL"], hoursPerWeek: 6 }, mockRoadmap({ skills: ["Docker", "GraphQL"], hoursPerWeek: 6 }));
    expect(plan.map((s) => s.weekPlan.length)).toEqual([2, 2]);
    expect(plan.flatMap((s) => s.weekPlan.map((w) => w.week))).toEqual([1, 2, 3, 4]);
  });

  it("replaces untrusted links from the model with curated ones", () => {
    const plan = normalisePlan(
      { skills: ["Docker"], hoursPerWeek: 10 },
      { skills: [{ name: "docker", weeks: [{ focus: "Basics", tasks: ["Do it"], resources: [{ title: "Sketchy", url: "https://paid-course.example.com/docker", type: "course" }] }] }] },
    );
    expect(plan[0]!.weekPlan[0]!.resources[0]!.url).toBe("https://docs.docker.com/get-started/");
  });
});
