import { Router } from "express";
import { create, gaps, latest, updateSkill } from "../../controllers/career/roadmap.controller.js";
import { requireAuth } from "../../middleware/auth.js";
import { aiLimiter } from "../../middleware/rateLimit.js";
import { validateBody } from "../../middleware/validate.js";
import { createRoadmapSchema, gapsRequestSchema, skillStatusSchema } from "../../schemas/career/roadmap.schema.js";

/** Skill-gap roadmap. Mount at /api/roadmap. */
export const roadmapRouter = Router();

roadmapRouter.use(requireAuth);
roadmapRouter.get("/gaps", gaps);
roadmapRouter.post("/gaps", validateBody(gapsRequestSchema), gaps); // + pasted target JDs (no AI)
roadmapRouter.get("/", latest);
roadmapRouter.post("/", aiLimiter, validateBody(createRoadmapSchema), create);
roadmapRouter.patch("/skills/:name", validateBody(skillStatusSchema), updateSkill);
