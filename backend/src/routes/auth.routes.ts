import { Router } from "express";
import { demoLogin, login, logout, me, signup } from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";
import { loginSchema, signupSchema } from "../schemas/auth.schema.js";

export const authRouter = Router();

authRouter.post("/signup", authLimiter, validateBody(signupSchema), signup);
authRouter.post("/login", authLimiter, validateBody(loginSchema), login);
authRouter.post("/demo", authLimiter, demoLogin);
authRouter.post("/logout", logout);
authRouter.get("/me", requireAuth, me);
