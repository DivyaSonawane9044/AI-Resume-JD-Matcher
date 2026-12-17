import { Router } from "express";
import { listPlatforms } from "../controllers/platforms.controller.js";
import { requireAuth } from "../middleware/auth.js";

/** "Apply from one place" directory. Mounted at /api/platforms. */
export const platformsRouter = Router();

platformsRouter.use(requireAuth);
platformsRouter.get("/", listPlatforms);
