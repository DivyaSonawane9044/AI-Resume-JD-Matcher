import type { Request, Response } from "express";
import { isValidObjectId } from "mongoose";
import { AnalysisModel } from "../../models/Analysis.js";
import {
  InterviewSessionModel,
  toInterviewAnswerDTO,
  toInterviewSessionDTO,
  type QuestionType,
} from "../../models/career/InterviewSession.js";
import type { AnalysisResult } from "../../schemas/analysis.schema.js";
import { answerSchema, createInterviewSchema } from "../../schemas/career/interview.schema.js";
import { generateFeedback, generateQuestions } from "../../services/career/interview.service.js";
import { computeReadiness } from "../../services/career/readiness.js";
import { AppError } from "../../utils/AppError.js";

async function findOwned(req: Request) {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw AppError.notFound("Interview not found.");
  const session = await InterviewSessionModel.findOne({ _id: id, userId: req.userId });
  if (!session) throw AppError.notFound("Interview not found.");
  return session;
}

const readinessOf = (s: { questions: unknown[]; answers: { feedback: { score: number } }[] }) =>
  computeReadiness({ totalQuestions: s.questions.length, scores: s.answers.map((a) => a.feedback.score) });

export async function create(req: Request, res: Response) {
  const input = createInterviewSchema.parse(req.body);
  let jobDescription = input.jobDescription ?? "";
  let resumeText = input.resumeText;
  let jobTitle = input.jobTitle ?? "";
  let missingKeywords: string[] | undefined;

  if (input.analysisId) {
    const analysis = await AnalysisModel.findOne({ _id: input.analysisId, userId: req.userId });
    if (!analysis) throw AppError.notFound("Analysis not found.");
    jobDescription ||= analysis.jobDescription;
    resumeText ??= analysis.resumeText;
    jobTitle ||= analysis.jobTitle;
    missingKeywords = (analysis.result as AnalysisResult).missingKeywords;
  }

  const { data, ...source } = await generateQuestions({
    jobDescription,
    resumeText,
    jobTitle,
    missingKeywords,
    count: input.count,
    mix: input.mix,
  });

  const session = await InterviewSessionModel.create({
    userId: req.userId,
    analysisId: input.analysisId ?? null,
    jobTitle: jobTitle.slice(0, 120),
    jobDescription: jobDescription.trim().slice(0, 8000),
    questions: data.questions.map((q, i) => ({ id: `q${i + 1}`, ...q })),
    source: source.source,
    mockReason: source.source === "mock" ? source.mockReason : null,
  });
  res.status(201).json({ session: toInterviewSessionDTO(session) });
}

export async function list(req: Request, res: Response) {
  const items = await InterviewSessionModel.find({ userId: req.userId })
    .sort({ createdAt: -1 })
    .limit(50)
    .select("jobTitle status readiness source mockReason analysisId createdAt updatedAt questions.id answers.questionId")
    .lean();
  res.json({
    sessions: items.map((s) => ({
      id: String(s._id),
      jobTitle: s.jobTitle,
      status: s.status,
      readiness: s.readiness,
      analysisId: s.analysisId ? String(s.analysisId) : null,
      questionCount: s.questions?.length ?? 0,
      answeredCount: s.answers?.length ?? 0,
      source: s.source,
      mockReason: s.mockReason ?? null,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    })),
  });
}

export async function getOne(req: Request, res: Response) {
  res.json({ session: toInterviewSessionDTO(await findOwned(req)) });
}

export async function answer(req: Request, res: Response) {
  const { questionId, answer: text } = answerSchema.parse(req.body);
  const session = await findOwned(req);
  if (session.status === "completed") throw AppError.conflict("This interview is finished. Start a new one to practise again.");
  const question = session.questions.find((q) => q.id === questionId);
  if (!question) throw AppError.notFound("Question not found.");

  const { data: feedback, ...source } = await generateFeedback(
    { type: question.type as QuestionType, text: question.text, idealPoints: [...question.idealPoints] },
    text,
    session.jobTitle,
  );

  // Answering again replaces the earlier attempt.
  const idx = session.answers.findIndex((a) => a.questionId === questionId);
  if (idx >= 0) session.answers.splice(idx, 1);
  session.answers.push({
    questionId,
    answer: text,
    feedback,
    source: source.source,
    mockReason: source.source === "mock" ? source.mockReason : null,
    answeredAt: new Date(),
  });
  session.readiness = readinessOf(session);
  await session.save();

  const saved = session.answers.find((a) => a.questionId === questionId)!;
  res.status(201).json({ session: toInterviewSessionDTO(session), answer: toInterviewAnswerDTO(saved) });
}

export async function complete(req: Request, res: Response) {
  const session = await findOwned(req);
  if (!session.answers.length) throw AppError.badRequest("Answer at least one question before finishing.");
  session.status = "completed";
  session.readiness = readinessOf(session);
  await session.save();
  res.json({ session: toInterviewSessionDTO(session) });
}

export async function remove(req: Request, res: Response) {
  const session = await findOwned(req);
  await session.deleteOne();
  res.status(204).end();
}
