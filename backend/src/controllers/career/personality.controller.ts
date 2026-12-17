import type { Request, Response } from "express";
import { PersonalityResultModel } from "../../models/career/PersonalityResult.js";
import type { WorkStyleDimension } from "../../data/career/personalityItems.js";
import { submitPersonalitySchema } from "../../schemas/career/quest.schema.js";
import { describeScores, publicItems, scoreDimensions } from "../../services/career/personality.service.js";

const DISCLAIMER = "A self-reflection tool, not a psychological or clinical assessment.";

const toResultDTO = (r: { scores: { dimension: string; score: number }[]; takenAt: Date }) => ({
  ...describeScores(r.scores.map((s) => ({ dimension: s.dimension as WorkStyleDimension, score: s.score }))),
  takenAt: r.takenAt,
  disclaimer: DISCLAIMER,
});

export function items(_req: Request, res: Response) {
  res.json({ items: publicItems(), scale: { min: 1, max: 5 }, disclaimer: DISCLAIMER });
}

export async function submit(req: Request, res: Response) {
  const { answers } = submitPersonalitySchema.parse(req.body);
  const map = Object.fromEntries(answers.map((a) => [a.itemId, a.value]));
  const scores = scoreDimensions(map);
  const saved = await PersonalityResultModel.findOneAndUpdate(
    { userId: req.userId },
    { $set: { scores, answers: map, takenAt: new Date() } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
  res.status(201).json({ result: toResultDTO({ scores: saved.scores, takenAt: saved.takenAt }) });
}

export async function latest(req: Request, res: Response) {
  const r = await PersonalityResultModel.findOne({ userId: req.userId }).lean();
  res.json({ result: r ? toResultDTO({ scores: r.scores, takenAt: r.takenAt }) : null });
}
