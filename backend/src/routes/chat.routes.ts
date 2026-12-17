import { Router } from "express";
import { clear, history, send } from "../controllers/chat.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { aiLimiter } from "../middleware/rateLimit.js";

export const chatRouter = Router();

chatRouter.use(requireAuth);
chatRouter.post("/", aiLimiter, send);
chatRouter.get("/:analysisId", history);
chatRouter.delete("/:analysisId", clear);
