import type { Request, Response } from "express";
import { isValidObjectId, Types } from "mongoose";
import { AnalysisModel, toAnalysisDTO } from "../models/Analysis.js";
import { ChatMessageModel } from "../models/ChatMessage.js";
import { createAnalysisSchema } from "../schemas/analysis.schema.js";
import { extractResume } from "../services/extract.service.js";
import { createAnalysis } from "../services/analysis.service.js";
import { runAtsChecks } from "../services/ats.js";
import { AppError } from "../utils/AppError.js";

export async function create(req: Request, res: Response) {
  const { jobDescription, jobTitle } = createAnalysisSchema.parse(req.body);
  const file = req.file!; // guaranteed by uploadResume
  const { text: resumeText, pages: resumePages } = await extractResume(file.buffer);

  const analysis = await createAnalysis({
    userId: req.userId!,
    resumeText,
    resumeFileName: file.originalname.slice(0, 120),
    resumePages,
    jobDescription,
    jobTitle,
  });
  res.status(201).json({ analysis: toAnalysisDTO(analysis) });
}

export async function list(req: Request, res: Response) {
  const limit = Math.min(Number(req.query.limit) || 50, 100);
  const items = await AnalysisModel.find({ userId: req.userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .select("jobTitle company score source mockReason resumeFileName createdAt result.matchedKeywords result.missingKeywords")
    .lean();

  res.json({
    analyses: items.map((a) => ({
      id: String(a._id),
      jobTitle: a.jobTitle,
      company: a.company,
      score: a.score,
      source: a.source,
      mockReason: a.mockReason ?? null,
      resumeFileName: a.resumeFileName,
      matchedCount: a.result?.matchedKeywords?.length ?? 0,
      missingCount: a.result?.missingKeywords?.length ?? 0,
      createdAt: a.createdAt,
    })),
  });
}

export async function stats(req: Request, res: Response) {
  const userId = new Types.ObjectId(req.userId);
  const [agg] = await AnalysisModel.aggregate<{ count: number; average: number; best: number }>([
    { $match: { userId } },
    { $group: { _id: null, count: { $sum: 1 }, average: { $avg: "$score" }, best: { $max: "$score" } } },
  ]);
  const trend = await AnalysisModel.find({ userId }).sort({ createdAt: -1 }).limit(20).select("score jobTitle createdAt").lean();
  const topMissing = await AnalysisModel.aggregate<{ _id: string; count: number }>([
    { $match: { userId } },
    { $unwind: "$result.missingKeywords" },
    { $group: { _id: "$result.missingKeywords", count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
    { $limit: 6 },
  ]);

  res.json({
    count: agg?.count ?? 0,
    average: agg ? Math.round(agg.average) : 0,
    best: agg?.best ?? 0,
    trend: trend.reverse().map((t) => ({ id: String(t._id), score: t.score, jobTitle: t.jobTitle, createdAt: t.createdAt })),
    topMissing: topMissing.map((m) => ({ keyword: m._id, count: m.count })),
  });
}

async function findOwned(req: Request) {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw AppError.notFound("Analysis not found.");
  const analysis = await AnalysisModel.findOne({ _id: id, userId: req.userId });
  if (!analysis) throw AppError.notFound("Analysis not found.");
  return analysis;
}

export async function getOne(req: Request, res: Response) {
  res.json({ analysis: toAnalysisDTO(await findOwned(req)) });
}

/** ATS format check: deterministic, computed from the stored resume text on each request (no AI). */
export async function atsCheck(req: Request, res: Response) {
  const analysis = await findOwned(req);
  res.json({ report: runAtsChecks(analysis.resumeText, analysis.resumePages) });
}

export async function remove(req: Request, res: Response) {
  const analysis = await findOwned(req);
  await analysis.deleteOne();
  await ChatMessageModel.deleteMany({ analysisId: analysis._id }); // its chat history goes too
  res.status(204).end();
}
