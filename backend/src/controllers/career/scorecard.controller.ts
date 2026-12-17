import type { Request, Response } from "express";
import { buildScorecard } from "../../services/career/scorecard.service.js";

export async function scorecard(req: Request, res: Response) {
  res.json({ scorecard: await buildScorecard(req.userId!) });
}
