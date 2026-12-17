import { describe, expect, it } from "vitest";
import { AiResponseError, parseAiAnalysis, scoreSchema } from "../schemas/analysis.schema.js";
import { reconcileAnalysis } from "../services/analysis.service.js";

const section = { score: 70, feedback: "Solid.", strengths: ["a"], improvements: ["b"] };
const valid = {
  jobTitle: "Frontend Engineer",
  company: "Acme",
  summary: "Good fit.",
  score: 82,
  matchedKeywords: ["React", "TypeScript"],
  missingKeywords: ["GraphQL"],
  sections: { skills: section, experience: section, projects: section },
  bulletRewrites: [{ original: "Built a checkout flow in React", improved: "Built a React checkout flow used by [N] customers", reason: "Impact" }],
};

describe("scoreSchema: normalises the score formats models actually return", () => {
  it.each([
    [82, 82],
    [82.6, 83],
    ["82", 82],
    ["82/100", 82],
    ["82%", 82],
    [0.82, 82],
    [140, 100],
    [-5, 0],
    [1, 1], // integer 1 is a (bad) score of 1, not 100%
  ])("%j → %d", (input, expected) => {
    expect(scoreSchema.parse(input)).toBe(expected);
  });

  it("rejects non-numeric scores", () => {
    expect(scoreSchema.safeParse("excellent").success).toBe(false);
    expect(scoreSchema.safeParse(null).success).toBe(false);
  });
});

describe("parseAiAnalysis", () => {
  it("parses clean JSON", () => {
    expect(parseAiAnalysis(JSON.stringify(valid)).score).toBe(82);
  });

  it("strips ```json fences and surrounding prose", () => {
    const raw = "Sure! Here is the analysis:\n```json\n" + JSON.stringify(valid) + "\n```\nLet me know!";
    expect(parseAiAnalysis(raw).jobTitle).toBe("Frontend Engineer");
  });

  it("tolerates trailing commas", () => {
    const raw = JSON.stringify(valid).replace(/]}/, "],}").replace('"GraphQL"]', '"GraphQL",]');
    expect(parseAiAnalysis(raw).missingKeywords).toEqual(["GraphQL"]);
  });

  it("de-duplicates keywords case-insensitively and fills optional arrays", () => {
    const raw = JSON.stringify({
      ...valid,
      matchedKeywords: ["React", "react", " React ", "TypeScript"],
      bulletRewrites: undefined,
      sections: { ...valid.sections, projects: { score: "55", feedback: "Ok" } },
    });
    const out = parseAiAnalysis(raw);
    expect(out.matchedKeywords).toEqual(["React", "TypeScript"]);
    expect(out.bulletRewrites).toEqual([]);
    expect(out.sections.projects).toMatchObject({ score: 55, strengths: [], improvements: [] });
  });

  it("throws AiResponseError for non-JSON and for missing required fields", () => {
    expect(() => parseAiAnalysis("I can't help with that.")).toThrow(AiResponseError);
    const { summary: _omit, ...noSummary } = valid;
    expect(() => parseAiAnalysis(JSON.stringify(noSummary))).toThrow(/summary/);
  });
});

describe("reconcileAnalysis: guards against model mistakes", () => {
  const resume = "Frontend developer.\n• Built a checkout flow in React and TypeScript for 40,000 users\nSkills: React, TypeScript, CSS";
  const jd = "We need React, TypeScript, GraphQL and Docker experience. Strong CSS skills.";

  it("moves 'matched' keywords that are not in the resume to missing", () => {
    const ai = parseAiAnalysis(JSON.stringify({ ...valid, matchedKeywords: ["React", "Docker"], missingKeywords: ["GraphQL"] }));
    const out = reconcileAnalysis(ai, resume, jd);
    expect(out.matchedKeywords).toEqual(["React"]);
    expect(out.missingKeywords).toEqual(expect.arrayContaining(["GraphQL", "Docker"]));
  });

  it("removes a keyword from missing when it is also matched", () => {
    const ai = parseAiAnalysis(JSON.stringify({ ...valid, matchedKeywords: ["React"], missingKeywords: ["react", "GraphQL"] }));
    expect(reconcileAnalysis(ai, resume, jd).missingKeywords).toEqual(["GraphQL"]);
  });

  it("blends an over-generous AI score with real keyword coverage", () => {
    const ai = parseAiAnalysis(JSON.stringify({ ...valid, score: 98 }));
    const out = reconcileAnalysis(ai, resume, jd);
    expect(out.scoreBreakdown).toEqual({ ai: 98, keywordCoverage: 60 }); // 3 of 5 JD skills
    expect(out.score).toBe(Math.round(98 * 0.7 + 60 * 0.3));
  });

  it("flags rewritten bullets that invent numbers, and drops 'originals' not in the resume", () => {
    const ai = parseAiAnalysis(
      JSON.stringify({
        ...valid,
        bulletRewrites: [
          { original: "Built a checkout flow in React and TypeScript for 40,000 users", improved: "Shipped a React checkout for 40,000 users, lifting conversion 25%", reason: "" },
          { original: "Built a checkout flow in React and TypeScript for 40,000 users", improved: "Shipped a React checkout for 40,000 users", reason: "" },
          { original: "Led a team of 12 engineers at Google", improved: "Led 12 engineers", reason: "" },
        ],
      }),
    );
    const out = reconcileAnalysis(ai, resume, jd);
    expect(out.bulletRewrites).toHaveLength(2);
    expect(out.bulletRewrites[0]!.needsReview).toBe(true); // "25" isn't in the resume
    expect(out.bulletRewrites[1]!.needsReview).toBe(false);
  });
});

describe("reconcileAnalysis: keyword-stuffed rewrites", () => {
  it("flags a rewrite that adds a skill the resume never mentions, and strips bullet markers", () => {
    const resume = "• Built a React checkout flow used by 40,000 customers";
    const ai = parseAiAnalysis(
      JSON.stringify({
        ...valid,
        bulletRewrites: [
          { original: "• Built a React checkout flow used by 40,000 customers", improved: "• Built an accessible React checkout flow with GraphQL for 40,000 customers", reason: "" },
        ],
      }),
    );
    const [b] = reconcileAnalysis(ai, resume, "React and GraphQL").bulletRewrites;
    expect(b!.original).toBe("Built a React checkout flow used by 40,000 customers");
    expect(b!.needsReview).toBe(true);
    expect(b!.reviewNotes.join(" ")).toMatch(/GraphQL/);
  });
});
