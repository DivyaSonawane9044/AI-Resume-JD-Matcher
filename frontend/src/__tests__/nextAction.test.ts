import { describe, expect, it } from "vitest";
import { getNextAction } from "../components/dashboard/nextAction";
import type { AnalysisStats, AnalysisSummary } from "../types/api";

const summary = (o: Partial<AnalysisSummary> & { id: string; score: number; createdAt: string }): AnalysisSummary => ({
  jobTitle: "Frontend Engineer",
  company: "Acme",
  source: "gemini",
  mockReason: null,
  resumeFileName: "cv.pdf",
  matchedCount: 5,
  missingCount: 3,
  ...o,
});

function stats(list: AnalysisSummary[], topMissing: AnalysisStats["topMissing"] = []): AnalysisStats {
  const chronological = [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return {
    count: list.length,
    average: list.length ? Math.round(list.reduce((s, a) => s + a.score, 0) / list.length) : 0,
    best: Math.max(0, ...list.map((a) => a.score)),
    trend: chronological.map(({ id, score, jobTitle, createdAt }) => ({ id, score, jobTitle, createdAt })),
    topMissing,
  };
}

describe("getNextAction", () => {
  it("asks for a first analysis when there are none", () => {
    expect(getNextAction(stats([]), [])).toMatchObject({ id: "first-analysis", to: "/analyze" });
    expect(getNextAction(undefined, undefined).id).toBe("first-analysis");
  });

  it("sends a low latest score to that analysis's ATS check", () => {
    const list = [
      summary({ id: "new", score: 42, createdAt: "2026-03-02T00:00:00Z" }),
      summary({ id: "old", score: 90, createdAt: "2026-03-01T00:00:00Z" }),
    ];
    const a = getNextAction(stats(list), list);
    expect(a).toMatchObject({ id: "fix-ats", to: "/analysis/new?tab=ats" });
    expect(a.description).toContain("42");
  });

  it("uses the newest analysis by date, whatever the list order", () => {
    const list = [
      summary({ id: "old", score: 30, createdAt: "2026-01-01T00:00:00Z" }),
      summary({ id: "new", score: 80, createdAt: "2026-02-01T00:00:00Z" }),
    ];
    expect(getNextAction(stats(list), list).id).toBe("try-another");
  });

  it("points a partial match at its suggestions, counting the missing keywords", () => {
    const list = [summary({ id: "a1", score: 62, missingCount: 4, createdAt: "2026-03-01T00:00:00Z" })];
    const a = getNextAction(stats(list), list);
    expect(a).toMatchObject({ id: "improve-match", to: "/analysis/a1" });
    expect(a.description).toContain("4 missing keywords");
  });

  it("flags a recurring gap once the latest score is strong", () => {
    const list = [
      summary({ id: "a2", score: 81, createdAt: "2026-03-02T00:00:00Z" }),
      summary({ id: "a1", score: 70, createdAt: "2026-03-01T00:00:00Z" }),
    ];
    const a = getNextAction(stats(list, [{ keyword: "GraphQL", count: 2 }]), list);
    expect(a).toMatchObject({ id: "close-gap", to: "/analyze" });
    expect(a.title).toContain("GraphQL");
    expect(a.description).toContain("2 of your 2");
  });

  it("ignores one-off gaps and suggests another role", () => {
    const list = [summary({ id: "a1", score: 88, createdAt: "2026-03-01T00:00:00Z" })];
    expect(getNextAction(stats(list, [{ keyword: "Go", count: 1 }]), list).id).toBe("try-another");
  });

  it("falls back to the stats trend when the list is unavailable", () => {
    const list = [summary({ id: "t1", score: 40, createdAt: "2026-03-01T00:00:00Z" })];
    expect(getNextAction(stats(list), undefined)).toMatchObject({ id: "fix-ats", to: "/analysis/t1?tab=ats" });
  });
});
