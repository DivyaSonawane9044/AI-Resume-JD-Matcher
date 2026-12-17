import express from "express";
import cookieParser from "cookie-parser";
import { authRouter } from "../../routes/auth.routes.js";
import { questRouter } from "../../routes/career/quest.routes.js";
import { personalityRouter } from "../../routes/career/personality.routes.js";
import { scorecardRouter } from "../../routes/career/scorecard.routes.js";
import { errorHandler, notFound } from "../../middleware/errorHandler.js";

/** Quests/personality/scorecard routers mounted as routes/index.ts will mount them. */
export function createQuestsTestApp() {
  const app = express();
  app.use(express.json({ limit: "200kb" }));
  app.use(cookieParser());
  app.use("/api/auth", authRouter);
  app.use("/api/quests", questRouter);
  app.use("/api/personality", personalityRouter);
  app.use("/api/scorecard", scorecardRouter);
  app.use("/api", notFound);
  app.use(errorHandler);
  return app;
}
