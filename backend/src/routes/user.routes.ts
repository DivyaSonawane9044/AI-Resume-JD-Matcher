import { Router } from "express";
import { updatePreferences } from "../controllers/user.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { preferencesSchema } from "../schemas/auth.schema.js";

export const userRouter = Router();

userRouter.patch("/me/preferences", requireAuth, validateBody(preferencesSchema), updatePreferences);
