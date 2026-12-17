import type { Request, Response } from "express";
import type { UpdateCodingProfileInput } from "../../schemas/career/codingProfile.schema.js";
import { getCodingProfile, getCodingStats, updateCodingProfile } from "../../services/career/codingProfiles.service.js";

/** GET /api/coding-profiles */
export async function getHandles(req: Request, res: Response) {
  res.json(await getCodingProfile(req.userId!));
}

/** PUT /api/coding-profiles (validated; pasted profile URLs are reduced to the handle) */
export async function putHandles(req: Request, res: Response) {
  res.json(await updateCodingProfile(req.userId!, req.body as UpdateCodingProfileInput));
}

/** GET /api/coding-profiles/stats: public stats, cached 6h per platform. */
export async function stats(req: Request, res: Response) {
  res.json(await getCodingStats(req.userId!));
}
