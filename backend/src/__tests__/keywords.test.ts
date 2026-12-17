import { describe, expect, it } from "vitest";
import { findTerms, keywordCoverage, SKILL_TERMS, textMentions } from "../services/keywords.service.js";

describe("keyword matching", () => {
  it("matches symbols and dotted names as whole words", () => {
    expect(findTerms("Experience with C++, C# and Node.js")).toEqual(expect.arrayContaining(["C++", "C#", "Node.js"]));
    expect(textMentions("Built APIs with nodejs", "Node.js")).toBe(true);
  });

  it("does not match common English words that look like skills", () => {
    expect(findTerms("Handle the rest of the go-to-market work at Nimbus Analytics")).toEqual([]);
  });

  it("does not match a term inside a longer word", () => {
    expect(textMentions("Javascript expert", "Java")).toBe(false);
    expect(textMentions("Reactive programming", "React")).toBe(false);
  });

  it("computes coverage from the job description's terms", () => {
    expect(keywordCoverage("React and CSS", "React, CSS, GraphQL and Docker")).toMatchObject({
      matched: ["CSS", "React"],
      missing: ["GraphQL", "Docker"],
      coverage: 50,
    });
  });

  it("has unique labels (guards against entries being lost or duplicated)", () => {
    const labels = SKILL_TERMS.map((t) => t.label);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels).toEqual(expect.arrayContaining(["GraphQL", "Rust", "Go", "SQL"]));
  });
});

describe("keyword matching: rewrite guard regressions", () => {
  it("treats 'accessible' as an Accessibility claim (Gemini slipped it into rewrites)", () => {
    expect(findTerms("Built accessible UI components")).toContain("Accessibility");
  });
});
