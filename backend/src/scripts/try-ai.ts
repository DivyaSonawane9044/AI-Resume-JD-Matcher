/** Manual smoke test against the real Gemini API: `npm run try:ai`. Uses one request of quota. */
import { analyzeResume } from "../services/ai.js";
import { reconcileAnalysis } from "../services/analysis.service.js";
import { SAMPLE_JOBS, SAMPLE_RESUME } from "../data/samples.js";

const job = SAMPLE_JOBS[3]!;
const started = Date.now();
const res = await analyzeResume(SAMPLE_RESUME, job.jd, job.jobTitle);
const ms = Date.now() - started;
const final = reconcileAnalysis(res.analysis, SAMPLE_RESUME, job.jd);

console.log({ source: res.source, ...(res.source === "gemini" ? { model: res.model } : { mockReason: res.mockReason }), ms });
console.log({ aiScore: res.analysis.score, finalScore: final.score, breakdown: final.scoreBreakdown });
console.log("AI matched:", res.analysis.matchedKeywords.join(", "));
console.log("Verified matched:", final.matchedKeywords.join(", "));
console.log("Missing:", final.missingKeywords.join(", "));
console.log("Summary:", final.summary);
for (const b of final.bulletRewrites) console.log(`- ${b.original}\n  → ${b.improved}${b.needsReview ? "  [needs review]" : ""}`);
