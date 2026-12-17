import express from "express";
import cookieParser from "cookie-parser";
import { authRouter } from "../../routes/auth.routes.js";
import { analysisRouter } from "../../routes/analysis.routes.js";
import { interviewRouter } from "../../routes/career/interview.routes.js";
import { roadmapRouter } from "../../routes/career/roadmap.routes.js";
import { errorHandler, notFound } from "../../middleware/errorHandler.js";

/**
 * The career routers mounted the same way routes/index.ts will mount them, without touching
 * the shared app while other features are being wired in.
 */
export function createCareerTestApp() {
  const app = express();
  app.use(express.json({ limit: "200kb" }));
  app.use(cookieParser());
  app.use("/api/auth", authRouter);
  app.use("/api/analyses", analysisRouter);
  app.use("/api/interviews", interviewRouter);
  app.use("/api/roadmap", roadmapRouter);
  app.use("/api", notFound);
  app.use(errorHandler);
  return app;
}
