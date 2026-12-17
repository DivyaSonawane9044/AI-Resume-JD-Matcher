import { Router } from "express";
import { getHandles, putHandles, stats } from "../../controllers/career/codingProfiles.controller.js";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { updateCodingProfileSchema } from "../../schemas/career/codingProfile.schema.js";

/** The user's coding-platform handles and their public stats. Mounted at /api/coding-profiles. */
export const codingProfilesRouter = Router();

codingProfilesRouter.use(requireAuth);
codingProfilesRouter.get("/", getHandles);
codingProfilesRouter.put("/", validateBody(updateCodingProfileSchema), putHandles);
codingProfilesRouter.get("/stats", stats);
