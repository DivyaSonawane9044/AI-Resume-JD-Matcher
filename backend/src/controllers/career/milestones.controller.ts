import type { Request, Response } from "express";
import { computeMilestones } from "../../services/career/milestones.js";
import { loadMilestoneFacts } from "../../services/career/milestoneSources.js";

/** GET /api/milestones: badges earned from the user's real records, plus streak and XP. */
export async function getMilestones(req: Request, res: Response) {
  const facts = await loadMilestoneFacts(req.userId!);
  res.json(computeMilestones(facts, new Date()));
}
