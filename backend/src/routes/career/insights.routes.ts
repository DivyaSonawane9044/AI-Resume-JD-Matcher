import { Router } from "express";
import { companies, salary } from "../../controllers/career/insights.controller.js";
import { requireAuth } from "../../middleware/auth.js";

/** Salary insights and "Direct from company" boards, computed from job listings. Mounted at /api/insights. */
export const insightsRouter = Router();

insightsRouter.get("/salary", requireAuth, salary);
insightsRouter.get("/companies", requireAuth, companies);
