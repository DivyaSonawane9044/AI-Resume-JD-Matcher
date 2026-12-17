import { describe, expect, it } from "vitest";
import { isDeepStrictEqual } from "node:util";
import { CODING_PROBLEMS, DIFFICULTIES, PROBLEM_TAGS, findProblem } from "../../data/career/codingProblems.js";
import { allTestsOf, practiceStreak } from "../../services/career/code.service.js";
import { maxLoopDepth, mockCodeFeedback } from "../../services/career/codeFeedback.service.js";
import { codeFeedbackSchema } from "../../schemas/career/code.schema.js";
import { normaliseHandle, updateCodingProfileSchema } from "../../schemas/career/codingProfile.schema.js";
import { REFERENCE_SOLUTIONS } from "./codingReferences.js";

const clone = <T>(x: T): T => structuredClone(x);

describe("Code Quest problem set", () => {
  it("has at least 24 problems across every difficulty and topic", () => {
    expect(CODING_PROBLEMS.length).toBeGreaterThanOrEqual(24);
    for (const d of DIFFICULTIES) expect(CODING_PROBLEMS.some((p) => p.difficulty === d)).toBe(true);
    const tags = new Set(CODING_PROBLEMS.flatMap((p) => p.tags));
    for (const t of PROBLEM_TAGS) expect(tags.has(t), `no problem tagged ${t}`).toBe(true);
  });

  it("has unique ids and URL-safe unique slugs", () => {
    const slugs = CODING_PROBLEMS.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(CODING_PROBLEMS.map((p) => p.id)).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    expect(findProblem("two-sum")?.functionName).toBe("twoSum");
    expect(findProblem("nope")).toBeUndefined();
  });

  it.each(CODING_PROBLEMS.map((p) => [p.slug, p] as const))("%s is complete", (_slug, p) => {
    expect(p.title.trim()).not.toBe("");
    expect(p.statement.trim().length).toBeGreaterThan(40);
    expect(p.hint.trim()).not.toBe("");
    expect(p.tags.length).toBeGreaterThan(0);
    expect(p.examples).toHaveLength(2);
    expect(p.tests.length).toBeGreaterThanOrEqual(6);
    // Starter code defines the function the runner calls, and parses.
    expect(p.starterCode).toMatch(new RegExp(`function ${p.functionName}\\(`));
    expect(p.signature.startsWith(`${p.functionName}(`)).toBe(true);
    expect(() => new Function(p.starterCode)).not.toThrow();
    // Everything is plain JSON (it travels to the browser sandbox unchanged).
    expect(JSON.parse(JSON.stringify(allTestsOf(p)))).toEqual(allTestsOf(p));
  });

  it.each(CODING_PROBLEMS.map((p) => [p.slug, p] as const))("%s: expected outputs match the reference solution", (slug, p) => {
    const ref = REFERENCE_SOLUTIONS[slug];
    expect(ref, `missing reference for ${slug}`).toBeTypeOf("function");
    for (const t of allTestsOf(p)) {
      const actual = ref!(...clone(t.args));
      expect(isDeepStrictEqual(actual, t.expected), `${slug}(${JSON.stringify(t.args)}) → ${JSON.stringify(actual)}, data says ${JSON.stringify(t.expected)}`).toBe(true);
    }
  });
});

describe("practice streak", () => {
  const at = (iso: string) => new Date(iso);
  const now = at("2026-12-17T10:00:00Z");

  it("counts consecutive days ending today or yesterday", () => {
    expect(practiceStreak([], now)).toBe(0);
    expect(practiceStreak([at("2026-12-17T01:00:00Z"), at("2026-12-16T23:00:00Z"), at("2026-12-15T08:00:00Z")], now)).toBe(3);
    expect(practiceStreak([at("2026-12-16T08:00:00Z"), at("2026-12-15T08:00:00Z")], now)).toBe(2);
    expect(practiceStreak([at("2026-12-15T08:00:00Z")], now)).toBe(0);
    expect(practiceStreak([at("2026-12-17T08:00:00Z"), at("2026-12-15T08:00:00Z")], now)).toBe(1);
  });

  it("uses the user's time zone for day boundaries", () => {
    // 20:00 UTC on the 16th is 01:30 on the 17th in India (offset -330).
    const dates = [at("2026-12-16T20:00:00Z"), at("2026-12-16T05:00:00Z")];
    expect(practiceStreak(dates, now, 0)).toBe(1);
    expect(practiceStreak(dates, now, -330)).toBe(2);
  });
});

describe("rule-based code feedback (mock)", () => {
  it("measures loop nesting, ignoring comments and strings", () => {
    expect(maxLoopDepth("const x = 1;")).toBe(0);
    expect(maxLoopDepth("for (const a of xs) { total += a; }")).toBe(1);
    expect(maxLoopDepth("for (let i=0;i<n;i++) {\n for (let j=0;j<n;j++) { x++; }\n}")).toBe(2);
    expect(maxLoopDepth("xs.forEach((x) => {\n  for (const y of ys) { z(x, y); }\n});")).toBe(2);
    expect(maxLoopDepth("// for (a) { for (b) {} }\nconst s = 'for while';")).toBe(0);
  });

  it("flags nested loops, linear lookups and unmemoised recursion", () => {
    const nested = mockCodeFeedback({ mode: "review", slug: "two-sum", code: "function twoSum(nums, target) {\n  for (let i = 0; i < nums.length; i++) {\n    for (let j = i + 1; j < nums.length; j++) {\n      if (nums[i] + nums[j] == target) return [i, j];\n    }\n  }\n}" });
    expect(nested.timeComplexity).toBe("O(n²)");
    expect(nested.tips.join(" ")).toMatch(/nested 2 deep/);
    expect(nested.tips.join(" ")).toMatch(/===/);
    expect(nested.summary).toMatch(/Pair With Target Sum/);
    expect(codeFeedbackSchema.parse(nested)).toEqual(nested);

    const lookup = mockCodeFeedback({ mode: "explain", code: "function f(a, b) { const out = []; for (const x of a) if (b.includes(x)) out.push(x); return out; }" });
    expect(lookup.timeComplexity).toBe("O(n²)");
    expect(lookup.tips.join(" ")).toMatch(/Set/);

    const fib = mockCodeFeedback({ mode: "explain", code: "function fib(n) { return n < 2 ? n : fib(n - 1) + fib(n - 2); }" });
    expect(fib.timeComplexity).toBe("Possibly exponential");
    expect(fib.tips.join(" ")).toMatch(/memoisation/);

    const fine = mockCodeFeedback({ mode: "explain", code: "const add = (a, b) => a + b;\nreturn add(1, 2);" });
    expect(fine.timeComplexity).toBe("O(1)");
    expect(fine.tips).toHaveLength(1);
  });
});

describe("coding handles", () => {
  it("reduces pasted profile URLs and @handles to the bare handle", () => {
    expect(normaliseHandle("github", "https://github.com/octo-cat/")).toBe("octo-cat");
    expect(normaliseHandle("github", "github.com/octo-cat?tab=repositories")).toBe("octo-cat");
    expect(normaliseHandle("codeforces", "https://codeforces.com/profile/tourist")).toBe("tourist");
    expect(normaliseHandle("leetcode", "https://leetcode.com/u/asha_r/")).toBe("asha_r");
    expect(normaliseHandle("codechef", "https://www.codechef.com/users/asha_r")).toBe("asha_r");
    expect(normaliseHandle("hackerrank", "@asha.r")).toBe("asha.r");
    // A URL from another site isn't trusted as a handle (and then fails the format check).
    expect(normaliseHandle("github", "https://evil.com/alice")).toBe("https://evil.com/alice");
  });

  it("validates each platform's format and allows clearing", () => {
    expect(updateCodingProfileSchema.parse({ github: "https://github.com/asha", codechef: "" })).toEqual({ github: "asha", codechef: "" });
    for (const bad of [{ github: "-asha" }, { github: "a--b" }, { github: "x".repeat(40) }, { codeforces: "ab" }, { codechef: "1abc" }, { leetcode: "has space" }, { github: "https://evil.com/alice" }, { twitter: "x" }]) {
      expect(updateCodingProfileSchema.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
    }
  });
});
