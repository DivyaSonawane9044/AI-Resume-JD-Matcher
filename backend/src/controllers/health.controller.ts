import type { Request, Response } from "express";
import { dbStatus } from "../config/db.js";
import { env } from "../config/env.js";

export function getHealth(_req: Request, res: Response) {
  const db = dbStatus();
  res.status(db === "connected" ? 200 : 503).json({
    status: db === "connected" ? "ok" : "degraded",
    uptime: Math.round(process.uptime()),
    db,
    aiMode: env.aiMode,
    timestamp: new Date().toISOString(),
  });
}
