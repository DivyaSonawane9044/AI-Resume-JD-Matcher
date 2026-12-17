import { env } from "./config/env.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { createApp } from "./app.js";
import { logger } from "./utils/logger.js";
import { seedDemoData } from "./services/seed.js";
import { startJobScheduler } from "./services/jobs/scheduler.js";
import { startWeeklyDigestScheduler } from "./services/career/weeklyEmail.js";

async function main() {
  await connectDB();
  await seedDemoData();
  const app = createApp();

  const server = app.listen(env.PORT, () => {
    logger.info(`API listening on http://localhost:${env.PORT}  (AI mode: ${env.aiMode})`);
  });
  // Refreshes real job listings in the background (JOBS_SCHEDULER=off to disable).
  const stopJobs = startJobScheduler();
  const stopWeekly = startWeeklyDigestScheduler();

  const shutdown = async (signal: string) => {
    logger.info(`${signal} received, shutting down…`);
    server.close();
    stopJobs();
    stopWeekly();
    await disconnectDB();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((err) => {
  logger.error("Failed to start server:", err);
  process.exit(1);
});
