/**
 * Code Quest: practice problems, submissions and progress stats.
 *
 * Where the tests run, and why the server trusts the result:
 * User code is NEVER executed on the server. The browser runs it in a sandboxed iframe + worker
 * (frontend/src/lib/career/sandbox.ts) and reports how many tests passed. That means a determined
 * user can fetch the hidden tests (GET /problems/:slug/tests) or post a fake `passed` count. We
 * accept that trade-off on purpose: Code Quest is private practice, not a contest or a hiring
 * signal, nothing is ranked against other users, and running untrusted code server-side would need
 * a real isolation service. What we still guarantee: the problem exists, `total` matches the
 * problem's real test count, `passed <= total`, and the code is stored (≤ 20k chars) with it.
 */
import { Types } from "mongoose";
import { CODING_PROBLEMS, DIFFICULTIES, findProblem, type CodingProblem, type Difficulty } from "../../data/career/codingProblems.js";
import { CodeSubmissionModel } from "../../models/career/CodeSubmission.js";
import type { SubmissionInput } from "../../schemas/career/code.schema.js";
import { AppError } from "../../utils/AppError.js";

const DAY_MS = 86_400_000;

/** Every test Submit runs: the visible examples first, then the hidden ones. */
export const allTestsOf = (p: CodingProblem) => [...p.examples.map(({ args, expected }) => ({ args, expected })), ...p.tests];
export const totalTestsOf = (p: CodingProblem) => p.examples.length + p.tests.length;

function requireProblem(slug: string): CodingProblem {
  const problem = findProblem(slug);
  if (!problem) throw AppError.notFound("That problem doesn't exist.");
  return problem;
}

type Progress = { solved: boolean; attempted: boolean; bestPassed: number; lastSubmittedAt: Date | null };

async function progressBySlug(userId: string): Promise<Map<string, Progress>> {
  const rows = await CodeSubmissionModel.aggregate<{ _id: string; solved: boolean; bestPassed: number; last: Date }>([
    { $match: { userId: new Types.ObjectId(userId) } },
    {
      $group: {
        _id: "$slug",
        solved: { $max: { $eq: ["$passed", "$total"] } },
        bestPassed: { $max: "$passed" },
        last: { $max: "$createdAt" },
      },
    },
  ]);
  return new Map(rows.map((r) => [r._id, { solved: r.solved, attempted: true, bestPassed: r.bestPassed, lastSubmittedAt: r.last }]));
}

const summaryOf = (p: CodingProblem) => ({
  id: p.id,
  slug: p.slug,
  title: p.title,
  difficulty: p.difficulty,
  tags: p.tags,
});

/** GET /api/code/problems: the list without statements or tests, plus this user's progress. */
export async function listProblems(userId: string) {
  const progress = await progressBySlug(userId);
  return CODING_PROBLEMS.map((p) => {
    const mine = progress.get(p.slug);
    return { ...summaryOf(p), testCount: totalTestsOf(p), solved: mine?.solved ?? false, attempted: mine?.attempted ?? false };
  });
}

/** GET /api/code/problems/:slug: everything except the hidden tests. */
export async function getProblem(userId: string, slug: string) {
  const p = requireProblem(slug);
  const mine = (await progressBySlug(userId)).get(p.slug);
  return {
    ...summaryOf(p),
    functionName: p.functionName,
    signature: p.signature,
    statement: p.statement,
    starterCode: p.starterCode,
    hint: p.hint,
    examples: p.examples,
    hiddenTestCount: p.tests.length,
    testCount: totalTestsOf(p),
    solved: mine?.solved ?? false,
    attempted: mine?.attempted ?? false,
  };
}

/** GET /api/code/problems/:slug/tests: examples + hidden tests, for Submit (see the note at the top). */
export function getProblemTests(slug: string) {
  const p = requireProblem(slug);
  return { slug: p.slug, functionName: p.functionName, tests: allTestsOf(p) };
}

/** POST /api/code/submissions */
export async function recordSubmission(userId: string, input: SubmissionInput) {
  const p = requireProblem(input.slug);
  const total = totalTestsOf(p);
  if (input.total !== total) throw AppError.badRequest(`This problem has ${total} tests; run Submit again to check all of them.`);

  const wasSolved = await CodeSubmissionModel.exists({ userId, slug: p.slug, $expr: { $eq: ["$passed", "$total"] } });
  const doc = await CodeSubmissionModel.create({ userId, slug: p.slug, passed: input.passed, total, code: input.code });
  const accepted = input.passed === total;
  return {
    submission: { id: doc.id as string, slug: doc.slug, passed: doc.passed, total: doc.total, accepted, createdAt: doc.createdAt },
    accepted,
    firstSolve: accepted && !wasSolved,
  };
}

/** Day number in the user's time zone. `tzOffsetMinutes` is Date#getTimezoneOffset() (IST = -330). */
export const dayNumber = (d: Date, tzOffsetMinutes = 0) => Math.floor((d.getTime() - tzOffsetMinutes * 60_000) / DAY_MS);

/**
 * Consecutive days with at least one submission, ending today, or yesterday if today has none yet
 * (so the streak doesn't look broken first thing in the morning).
 */
export function practiceStreak(dates: Date[], now: Date, tzOffsetMinutes = 0): number {
  const days = new Set(dates.map((d) => dayNumber(d, tzOffsetMinutes)));
  const today = dayNumber(now, tzOffsetMinutes);
  let day = days.has(today) ? today : today - 1;
  let streak = 0;
  while (days.has(day)) {
    streak++;
    day--;
  }
  return streak;
}

/** GET /api/code/stats */
export async function codeStats(userId: string, { now = new Date(), tzOffsetMinutes = 0 } = {}) {
  const progress = await progressBySlug(userId);
  const empty = () => Object.fromEntries(DIFFICULTIES.map((d) => [d, 0])) as Record<Difficulty, number>;
  const solved = empty();
  const totals = empty();
  for (const p of CODING_PROBLEMS) {
    totals[p.difficulty]++;
    if (progress.get(p.slug)?.solved) solved[p.difficulty]++;
  }

  // A year of activity is plenty for a streak; only dates are loaded.
  const since = new Date(now.getTime() - 366 * DAY_MS);
  const activity = await CodeSubmissionModel.find({ userId, createdAt: { $gte: since } }, { createdAt: 1 }).lean();
  const recent = await CodeSubmissionModel.find({ userId }, { slug: 1, passed: 1, total: 1, createdAt: 1 }).sort({ createdAt: -1 }).limit(8).lean();

  return {
    solved: { ...solved, total: solved.easy + solved.medium + solved.hard },
    totals: { ...totals, total: CODING_PROBLEMS.length },
    attempted: progress.size,
    submissions: await CodeSubmissionModel.countDocuments({ userId }),
    streakDays: practiceStreak(
      activity.map((a) => a.createdAt as Date),
      now,
      tzOffsetMinutes,
    ),
    recent: recent.map((r) => {
      const p = findProblem(r.slug);
      return {
        id: String(r._id),
        slug: r.slug,
        title: p?.title ?? r.slug,
        difficulty: p?.difficulty ?? null,
        passed: r.passed,
        total: r.total,
        accepted: r.passed === r.total,
        createdAt: r.createdAt as Date,
      };
    }),
  };
}
