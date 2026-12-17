import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import { env } from "./config/env.js";
import { apiRouter } from "./routes/index.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";

/** Builds the Express app without starting it, so tests can import it directly. */
export function createApp() {
  const app = express();

  // Correct client IPs for rate limiting behind Render (and the Vercel rewrite). See TRUST_PROXY.
  app.set("trust proxy", env.TRUST_PROXY);
  app.disable("x-powered-by");

  app.use(helmet());
  app.use(
    cors({
      origin: env.clientOrigins,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "200kb" }));
  app.use(cookieParser());
  if (!env.isTest) app.use(morgan(env.isProd ? "combined" : "dev"));

  app.use("/api", apiRouter);
  app.use("/api", notFound);

  app.use(errorHandler);
  return app;
}
