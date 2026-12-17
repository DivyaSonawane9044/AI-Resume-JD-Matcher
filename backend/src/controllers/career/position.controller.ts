import type { Request, Response } from "express";
import { positionRequestSchema } from "../../schemas/career/position.schema.js";
import { latestPosition, runPosition } from "../../services/career/position.service.js";
import { ROLE_PROFILES } from "../../data/career/roleProfiles.js";

/** POST /api/position { targetRoles? } → fit estimate per role against its common requirements. */
export async function create(req: Request, res: Response) {
  const { targetRoles } = positionRequestSchema.parse(req.body ?? {});
  res.status(201).json({ report: await runPosition(req.userId!, targetRoles) });
}

/** GET /api/position/latest */
export async function latest(req: Request, res: Response) {
  res.json({ report: await latestPosition(req.userId!) });
}

/** GET /api/position/roles: the role names with a requirement set (for the chip selector). */
export function roles(_req: Request, res: Response) {
  res.json({ roles: ROLE_PROFILES.map((r) => ({ id: r.id, title: r.title })) });
}
