import { describe, expect, it } from "vitest";
import { BANK_TRACKS, QUESTION_BANKS, TRACK_TOPICS, ALL_BANK_QUESTIONS } from "../../data/career/questionBanks.js";
import { PERSONALITY_ITEMS, WORK_STYLE_DIMENSIONS } from "../../data/career/personalityItems.js";
import {
  computeQuestStats,
  gradeQuiz,
  pickFromBank,
  shuffleOptions,
  validateAiQuestions,
} from "../../services/career/quest.service.js";
import { bandFor, describeScores, itemValue, scoreDimensions, scorePersonality } from "../../services/career/personality.service.js";

/** Small deterministic PRNG so shuffles are reproducible in tests. */
const seeded = (seed = 42) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe("question banks", () => {
  it.each(BANK_TRACKS)("%s has at least 25 well-formed questions", (track) => {
    const bank = QUESTION_BANKS[track];
    expect(bank.length).toBeGreaterThanOrEqual(25);
    for (const q of bank) {
      expect(q.options, q.id).toHaveLength(4);
      expect(new Set(q.options.map((o) => o.trim().toLowerCase())).size, q.id).toBe(4);
      expect(Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex <= 3, q.id).toBe(true);
      expect(q.text.length, q.id).toBeGreaterThan(10);
      expect(q.explanation.length, q.id).toBeGreaterThan(10);
      expect(q.topic, q.id).toBeTruthy();
    }
    expect(TRACK_TOPICS[track].length).toBeGreaterThanOrEqual(3);
  });

  it("has unique ids and unique question texts across all tracks", () => {
    const ids = ALL_BANK_QUESTIONS.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    const texts = ALL_BANK_QUESTIONS.map((q) => q.text.toLowerCase());
    expect(new Set(texts).size).toBe(texts.length);
  });
});

describe("pickFromBank", () => {
  it("returns the requested count, no duplicates, answers still pointing at the right option", () => {
    const { questions } = pickFromBank({ track: "engineering", difficulty: "mixed", count: 12 }, seeded());
    expect(questions).toHaveLength(12);
    expect(new Set(questions.map((q) => q.id)).size).toBe(12);
    for (const q of questions) {
      const original = QUESTION_BANKS.engineering.find((b) => b.id === q.id)!;
      expect(q.options[q.answerIndex]).toBe(original.options[original.answerIndex]);
    }
  });

  it("filters by topic and difficulty, topping up with a note when there aren't enough", () => {
    const easyLogic = pickFromBank({ track: "aptitude", topic: "Logical reasoning", difficulty: "easy", count: 5 }, seeded());
    expect(easyLogic.questions).toHaveLength(5);
    expect(easyLogic.questions.every((q) => q.topic === "Logical reasoning")).toBe(true);
    expect(easyLogic.note).toMatch(/difficulty/);

    const tooMany = pickFromBank({ track: "aptitude", topic: "Data interpretation", difficulty: "mixed", count: 20 }, seeded());
    expect(tooMany.questions).toHaveLength(20);
    expect(tooMany.note).toMatch(/Only \d+ bank questions matched/);
  });

  it("shuffleOptions keeps the correct option attached", () => {
    const q = { options: ["a", "b", "c", "d"], answerIndex: 2 };
    for (let s = 1; s < 20; s++) {
      const out = shuffleOptions(q, seeded(s));
      expect(out.options[out.answerIndex]).toBe("c");
      expect([...out.options].sort()).toEqual(["a", "b", "c", "d"]);
    }
  });
});

describe("gradeQuiz", () => {
  const questions = [
    { id: "q1", answerIndex: 0, topic: "A" },
    { id: "q2", answerIndex: 1, topic: "A" },
    { id: "q3", answerIndex: 2, topic: "B" },
    { id: "q4", answerIndex: 3, topic: "B" },
  ];

  it("grades correct, wrong, unanswered and missing responses", () => {
    const r = gradeQuiz(questions, [
      { questionId: "q1", choiceIndex: 0 },
      { questionId: "q2", choiceIndex: 3 },
      { questionId: "q3", choiceIndex: null },
      { questionId: "bogus", choiceIndex: 1 },
    ]);
    expect(r).toMatchObject({ correct: 1, total: 4, score: 25 });
    expect(r.responses.map((x) => x.correct)).toEqual([true, false, false, false]);
    expect(r.responses[3]).toEqual({ questionId: "q4", choiceIndex: null, correct: false });
    expect(r.topicBreakdown).toEqual([
      { topic: "A", correct: 1, total: 2 },
      { topic: "B", correct: 0, total: 2 },
    ]);
  });

  it("uses the first response per question (no answer-spraying)", () => {
    const r = gradeQuiz(questions, [
      { questionId: "q1", choiceIndex: 2 },
      { questionId: "q1", choiceIndex: 0 },
    ]);
    expect(r.responses[0]).toMatchObject({ choiceIndex: 2, correct: false });
  });

  it("scores 100 when everything is right", () => {
    const r = gradeQuiz(questions, questions.map((q) => ({ questionId: q.id, choiceIndex: q.answerIndex })));
    expect(r.score).toBe(100);
  });
});

describe("validateAiQuestions", () => {
  const good = { text: "What does CPU stand for?", options: ["Central processing unit", "Core power unit", "Central program utility", "Computer personal unit"], answerIndex: 0, explanation: "Standard term.", topic: "Hardware" };

  it("keeps valid questions and assigns ids", () => {
    const { valid, rejected } = validateAiQuestions([good], "General");
    expect(rejected).toBe(0);
    expect(valid[0]).toMatchObject({ id: "ai-1", topic: "Hardware", answerIndex: 0 });
  });

  it("rejects wrong option counts, bad answer indexes, duplicate options and duplicate questions", () => {
    const { valid, rejected } = validateAiQuestions(
      [
        good,
        { ...good, text: "Three options only?", options: ["a", "b", "c"] },
        { ...good, text: "Five options here?", options: ["a", "b", "c", "d", "e"] },
        { ...good, text: "Answer index out of range?", answerIndex: 4 },
        { ...good, text: "Fractional answer index?", answerIndex: 1.5 },
        { ...good, text: "Repeated options inside?", options: ["Yes", "yes", "No", "Maybe"] },
        { ...good, text: "Empty option inside it?", options: ["a", "", "c", "d"] },
        { ...good, text: "  what does CPU stand for  " },
        { ...good, text: "" },
      ],
      "General",
    );
    expect(valid).toHaveLength(1);
    expect(rejected).toBe(8);
  });

  it("rejects questions that duplicate ones already chosen and fills a missing topic", () => {
    const { valid } = validateAiQuestions([{ ...good, topic: "" }], "Fallback", "hard", [{ text: "Something else entirely" }]);
    expect(valid[0]).toMatchObject({ topic: "Fallback", difficulty: "hard" });
    expect(validateAiQuestions([good], "x", "easy", [{ text: good.text }]).valid).toHaveLength(0);
  });
});

describe("computeQuestStats", () => {
  it("summarises per track and finds weak topics from real attempts only", () => {
    const at = new Date("2026-12-01");
    const stats = computeQuestStats([
      { track: "aptitude", score: 40, submittedAt: at, topicBreakdown: [{ topic: "Quantitative", correct: 1, total: 4 }] },
      { track: "aptitude", score: 80, submittedAt: at, topicBreakdown: [{ topic: "Logical reasoning", correct: 4, total: 4 }] },
      { track: "aptitude", score: null, submittedAt: null, topicBreakdown: [] },
    ]);
    expect(stats.totalAttempts).toBe(2);
    expect(stats.tracks.find((t) => t.track === "aptitude")).toMatchObject({ attempts: 2, best: 80, average: 60 });
    expect(stats.tracks.find((t) => t.track === "engineering")).toMatchObject({ attempts: 0, best: null, average: null });
    expect(stats.weakTopics).toEqual([{ topic: "Quantitative", track: "aptitude", correct: 1, total: 4, accuracy: 25 }]);
    expect(stats.strongTopics[0]).toMatchObject({ topic: "Logical reasoning", accuracy: 100 });
  });
});

describe("personality scoring", () => {
  it("has 30 items, six per dimension, with reverse items in each", () => {
    expect(PERSONALITY_ITEMS).toHaveLength(30);
    expect(new Set(PERSONALITY_ITEMS.map((i) => i.id)).size).toBe(30);
    for (const d of WORK_STYLE_DIMENSIONS) {
      const items = PERSONALITY_ITEMS.filter((i) => i.dimension === d);
      expect(items).toHaveLength(6);
      expect(items.filter((i) => i.reverse).length).toBeGreaterThanOrEqual(1);
    }
    // interleaved: each page of five covers all five dimensions
    expect(new Set(PERSONALITY_ITEMS.slice(0, 5).map((i) => i.dimension)).size).toBe(5);
  });

  it("flips reverse-scored items", () => {
    expect(itemValue(5, true)).toBe(1);
    expect(itemValue(2, true)).toBe(4);
    expect(itemValue(4, false)).toBe(4);
  });

  it("scores 100 when agreeing with every normal item and disagreeing with every reverse item", () => {
    const answers = Object.fromEntries(PERSONALITY_ITEMS.map((i) => [i.id, i.reverse ? 1 : 5]));
    expect(scoreDimensions(answers).every((s) => s.score === 100)).toBe(true);
  });

  it("doesn't reward agreeing with everything (reverse items pull the score back)", () => {
    const answers = Object.fromEntries(PERSONALITY_ITEMS.map((i) => [i.id, 5]));
    // 4 normal items at 5 and 2 reverse items at 1 → mean 3.67 → 67
    expect(scoreDimensions(answers).every((s) => s.score === 67)).toBe(true);
  });

  it("scores a single dimension independently", () => {
    const answers = Object.fromEntries(PERSONALITY_ITEMS.map((i) => [i.id, 3]));
    for (const i of PERSONALITY_ITEMS.filter((x) => x.dimension === "organisation")) answers[i.id] = i.reverse ? 5 : 1;
    const scores = scoreDimensions(answers);
    expect(scores.find((s) => s.dimension === "organisation")!.score).toBe(0);
    expect(scores.find((s) => s.dimension === "drive")!.score).toBe(50);
  });

  it("builds plain-language strengths, watch-outs and environments", () => {
    const report = describeScores([
      { dimension: "openness", score: 90 },
      { dimension: "organisation", score: 20 },
      { dimension: "collaboration", score: 55 },
      { dimension: "drive", score: 70 },
      { dimension: "composure", score: 50 },
    ]);
    expect(bandFor(90)).toBe("high");
    expect(bandFor(20)).toBe("low");
    expect(report.strengths).toHaveLength(2);
    expect(report.watchOuts.length).toBeGreaterThanOrEqual(2);
    expect(report.environments.length).toBeGreaterThan(0);
    expect(report.summary).toMatch(/openness to ideas and drive/);
    expect(scorePersonality({}).dimensions.every((d) => d.score === 50)).toBe(true);
  });
});
