import { describe, expect, it } from "vitest";
import { computeReadiness, readinessBand } from "../../services/career/readiness.js";
import { detectStar, mockFeedback, mockQuestions, pointCovered } from "../../services/career/interviewMock.js";

describe("computeReadiness", () => {
  it("is 0 with no questions or no answers", () => {
    expect(computeReadiness({ totalQuestions: 0, scores: [] })).toBe(0);
    expect(computeReadiness({ totalQuestions: 6, scores: [] })).toBe(0);
  });

  it("is 100 only when every question gets a perfect score", () => {
    expect(computeReadiness({ totalQuestions: 5, scores: [10, 10, 10, 10, 10] })).toBe(100);
    expect(computeReadiness({ totalQuestions: 5, scores: [10, 10, 10, 10] })).toBe(90);
  });

  it("weights answer quality by coverage", () => {
    // half the questions answered perfectly → 100 × 1 × 0.75
    expect(computeReadiness({ totalQuestions: 6, scores: [10, 10, 10] })).toBe(75);
    // all answered at 6/10 → 60
    expect(computeReadiness({ totalQuestions: 4, scores: [6, 6, 6, 6] })).toBe(60);
  });

  it("clamps bad scores and ignores extra answers", () => {
    expect(computeReadiness({ totalQuestions: 2, scores: [15, -3] })).toBe(50);
    expect(computeReadiness({ totalQuestions: 1, scores: [10, 0] })).toBe(100);
  });

  it("bands readiness like the score ring", () => {
    expect(readinessBand(80)).toBe("ready");
    expect(readinessBand(60)).toBe("almost");
    expect(readinessBand(20)).toBe("practice");
  });
});

describe("mock interview", () => {
  const jd = "We need a React and TypeScript engineer with Node.js, Docker and AWS experience to build accessible web apps.";

  it("builds the requested number of questions from the JD, with a balanced mix", () => {
    const { questions } = mockQuestions({ jobDescription: jd, resumeText: "React TypeScript developer", jobTitle: "Frontend Engineer", count: 7 });
    expect(questions).toHaveLength(7);
    expect(new Set(questions.map((q) => q.type))).toEqual(new Set(["technical", "behavioural", "hr", "role"]));
    expect(questions.some((q) => q.text.includes("React"))).toBe(true);
    // a skill in the JD but not the resume becomes an honest gap question
    expect(questions.some((q) => /Your resume doesn't mention/.test(q.text))).toBe(true);
  });

  it("respects the requested mix", () => {
    const { questions } = mockQuestions({ jobDescription: jd, count: 5, mix: ["behavioural", "hr"] });
    expect(questions.every((q) => q.type === "behavioural" || q.type === "hr")).toBe(true);
    expect(questions).toHaveLength(5);
  });

  it("detects STAR parts and ideal-point coverage", () => {
    expect(detectStar("When I was at my last job we had to ship fast. I built a queue. It reduced latency by 40%.")).toEqual({
      situation: true,
      task: true,
      action: true,
      result: true,
    });
    expect(pointCovered("Measurable result", "the result was measurable")).toBe(true);
    expect(pointCovered("Communication with your team or stakeholders", "I wrote code")).toBe(false);
  });

  it("scores a strong behavioural answer above a weak one", () => {
    const q = mockQuestions({ jobDescription: jd, count: 5, mix: ["behavioural"] }).questions[0]!;
    const weak = mockFeedback(q, "I worked hard and it was fine.");
    const strong = mockFeedback(
      q,
      "In my previous role, during a product launch, the situation was a deadline moved up by a week. My task was to finish the checkout flow. " +
        "I prioritised the work with my team, split the feature into small pieces, communicated daily with stakeholders and cut scope we agreed was optional. " +
        "As a result we delivered on time, conversion improved by 12%, and I learned to raise risks earlier. The measurable result was a launch with zero rollbacks.",
    );
    expect(weak.score).toBeLessThan(5);
    expect(strong.score).toBeGreaterThanOrEqual(7);
    expect(strong.star).toEqual({ situation: true, task: true, action: true, result: true });
    expect(weak.improvements.join(" ")).toMatch(/Expand the answer/);
    expect(weak.sampleAnswer).toMatch(/\[/); // placeholders, never invented facts
  });

  it("returns no STAR checklist for non-behavioural questions", () => {
    const q = mockQuestions({ jobDescription: jd, count: 5, mix: ["technical"] }).questions[0]!;
    expect(mockFeedback(q, "I used React hooks to build a dashboard with 3 charts and tested it with Vitest.").star).toBeNull();
  });
});
