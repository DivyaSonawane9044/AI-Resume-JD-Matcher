import { seedDemoUser } from "./seed.service.js";
import { AnalysisModel } from "../models/Analysis.js";
import { mockAnalysis } from "./mockAi.service.js";
import { inputHash, reconcileAnalysis } from "./analysis.service.js";
import { SAMPLE_JOBS, SAMPLE_RESUME } from "../data/samples.js";
import { logger } from "../utils/logger.js";

/**
 * Runs on every startup. Safe to repeat: each step checks before inserting.
 * Demo analyses are generated offline (no API calls), so seeding never spends Gemini quota.
 */
export async function seedDemoData() {
  const demo = await seedDemoUser();
  if (await AnalysisModel.exists({ userId: demo._id })) return;

  const now = Date.now();
  for (const job of SAMPLE_JOBS) {
    const result = reconcileAnalysis(mockAnalysis(SAMPLE_RESUME, job.jd, job.jobTitle), SAMPLE_RESUME, job.jd);
    const createdAt = new Date(now - job.daysAgo * 24 * 60 * 60 * 1000);
    await AnalysisModel.create({
      userId: demo._id,
      jobTitle: job.jobTitle,
      company: "",
      jobDescription: job.jd,
      resumeFileName: "Aarav_Mehta_Resume.pdf",
      resumeText: SAMPLE_RESUME,
      score: result.score,
      result,
      source: "mock",
      mockReason: "sample",
      inputHash: inputHash(SAMPLE_RESUME, job.jd),
      createdAt,
      updatedAt: createdAt,
    });
  }
  logger.info(`Seeded ${SAMPLE_JOBS.length} demo analyses`);
}
