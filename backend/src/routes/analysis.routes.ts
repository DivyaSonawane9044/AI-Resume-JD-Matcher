import { Router } from "express";
import { atsCheck, create, getOne, list, remove, stats } from "../controllers/analysis.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { aiLimiter } from "../middleware/rateLimit.js";
import { uploadResume } from "../middleware/upload.js";

export const analysisRouter = Router();

analysisRouter.use(requireAuth);
analysisRouter.post("/", aiLimiter, uploadResume, create);
analysisRouter.get("/", list);
analysisRouter.get("/stats", stats);
analysisRouter.get("/:id", getOne);
analysisRouter.get("/:id/ats", atsCheck);
analysisRouter.delete("/:id", remove);
