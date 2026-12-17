import type { Request, Response } from "express";
import { isValidObjectId } from "mongoose";
import { QuizAttemptModel, remainingSeconds, toQuizAttemptDTO } from "../../models/career/QuizAttempt.js";
import { startQuestSchema, submitQuestSchema } from "../../schemas/career/quest.schema.js";
import {
  bankMatchCount,
  generateAiQuiz,
  gradeQuiz,
  pickFromBank,
  timeLimitFor,
  TRACK_LABELS,
} from "../../services/career/quest.service.js";
import { loadQuestStats } from "../../services/career/scorecard.service.js";
import { AppError } from "../../utils/AppError.js";

/** Seconds of slack for network delay when checking a submitted duration. */
const GRACE_SEC = 30;

async function findOwned(req: Request) {
  const { id } = req.params;
  if (typeof id !== "string" || !isValidObjectId(id)) throw AppError.notFound("Quiz not found.");
  const attempt = await QuizAttemptModel.findOne({ _id: id, userId: req.userId });
  if (!attempt) throw AppError.notFound("Quiz not found.");
  return attempt;
}

export async function start(req: Request, res: Response) {
  const input = startQuestSchema.parse(req.body);

  if (input.source === "bank" && input.track === "custom" && !bankMatchCount("custom", input.topic)) {
    throw AppError.badRequest("No curated questions match that topic yet. Choose AI-generated questions instead.");
  }

  const picked =
    input.source === "ai"
      ? await generateAiQuiz(input)
      : { ...pickFromBank(input), source: "bank" as const, mockReason: null };

  if (!picked.questions.length) throw AppError.badRequest("Couldn't build a quiz for that topic. Try another topic.");

  const source = picked.source === "gemini" ? "gemini" : picked.source === "mock" ? "mock" : "bank";
  const attempt = await QuizAttemptModel.create({
    userId: req.userId,
    track: input.track,
    topic: input.topic ?? "",
    difficulty: input.difficulty,
    questions: picked.questions,
    total: picked.questions.length,
    timeLimitSec: timeLimitFor(picked.questions.length),
    startedAt: new Date(),
    requestedSource: input.source,
    source,
    mockReason: picked.source === "mock" ? picked.mockReason : null,
    note: picked.note.slice(0, 300),
  });
  res.status(201).json({ attempt: toQuizAttemptDTO(attempt), attemptId: attempt.id as string, timeLimitSec: attempt.timeLimitSec });
}

export async function getOne(req: Request, res: Response) {
  res.json({ attempt: toQuizAttemptDTO(await findOwned(req)) });
}

export async function submit(req: Request, res: Response) {
  const input = submitQuestSchema.parse(req.body);
  const attempt = await findOwned(req);
  if (attempt.submittedAt) throw AppError.conflict("This quiz has already been submitted.");

  const graded = gradeQuiz(attempt.questions, input.responses);
  // The client's timer is the best measure, but never beyond what the server saw (plus slack) or the limit.
  const serverElapsed = Math.ceil((Date.now() - attempt.startedAt.getTime()) / 1000);
  const durationSec = Math.round(Math.min(input.durationSec || serverElapsed, serverElapsed + GRACE_SEC, attempt.timeLimitSec));

  // Conditional update: two submits racing each other can't both win.
  const updated = await QuizAttemptModel.findOneAndUpdate(
    { _id: attempt._id, userId: req.userId, submittedAt: null },
    {
      $set: {
        responses: graded.responses,
        score: graded.score,
        correct: graded.correct,
        topicBreakdown: graded.topicBreakdown,
        durationSec: Math.max(0, durationSec),
        submittedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );
  if (!updated) throw AppError.conflict("This quiz has already been submitted.");
  res.json({ attempt: toQuizAttemptDTO(updated) });
}

export async function history(req: Request, res: Response) {
  const items = await QuizAttemptModel.find({ userId: req.userId })
    .sort({ createdAt: -1 })
    .limit(50)
    .select("track topic difficulty score correct total durationSec timeLimitSec startedAt submittedAt requestedSource source mockReason")
    .lean();
  res.json({
    attempts: items.map((a) => ({
      id: String(a._id),
      track: a.track,
      label: TRACK_LABELS[a.track],
      topic: a.topic,
      difficulty: a.difficulty,
      status: a.submittedAt ? "submitted" : remainingSeconds(a) > 0 ? "in_progress" : "expired",
      score: a.score ?? null,
      correct: a.correct ?? null,
      total: a.total,
      durationSec: a.durationSec ?? null,
      startedAt: a.startedAt,
      submittedAt: a.submittedAt ?? null,
      requestedSource: a.requestedSource,
      source: a.source,
      mockReason: a.mockReason ?? null,
    })),
  });
}

export async function stats(req: Request, res: Response) {
  res.json(await loadQuestStats(req.userId!));
}
