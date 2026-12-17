import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";
import { refreshJobs } from "./refresh.js";

/**
 * Background refresh. Every tick, refreshes the feeds that are due (each feed has its own
 * interval: company boards 3h, Arbeitnow 4h, Remotive and Adzuna 6h) under the cross-instance
 * lock, at most FEEDS_PER_TICK at a time. Feeds become due at different times, so the load is
 * staggered, and a cold start is spread over the first few ticks.
 * Not started in tests or when JOBS_SCHEDULER=off.
 */
const FIRST_TICK_MS = 20_000;
const TICK_MS = 5 * 60_000;
const FEEDS_PER_TICK = 10;

let timer: NodeJS.Timeout | null = null;
let running = false;

async function tick() {
  if (running) return; // a slow tick never overlaps the next
  running = true;
  try {
    const res = await refreshJobs({ maxFeeds: FEEDS_PER_TICK });
    if (res.locked) logger.info("[jobs] another instance is refreshing; skipping this tick");
  } catch (err) {
    logger.error("[jobs] scheduled refresh failed:", err);
  } finally {
    running = false;
  }
}

export function startJobScheduler(): () => void {
  if (env.isTest || env.JOBS_SCHEDULER === "off") return () => undefined;
  if (timer) return stopJobScheduler;
  const first = setTimeout(() => {
    void tick();
    timer = setInterval(() => void tick(), TICK_MS);
    timer.unref();
  }, FIRST_TICK_MS);
  first.unref();
  timer = first;
  logger.info(`[jobs] scheduler started (every ${TICK_MS / 60_000} min, up to ${FEEDS_PER_TICK} feeds per tick)`);
  return stopJobScheduler;
}

export function stopJobScheduler() {
  if (timer) {
    clearTimeout(timer);
    clearInterval(timer);
  }
  timer = null;
}
