import { createHash } from "node:crypto";
import { AnalysisModel, type AnalysisDoc } from "../models/Analysis.js";
import { AnalysisCacheModel } from "../models/AnalysisCache.js";
import { aiAnalysisSchema, type AiAnalysis, type AnalysisResult } from "../schemas/analysis.schema.js";
import { analyzeResume, GEMINI_MODEL, PROMPT_VERSION, type AiSource } from "./ai.js";
import { findTerms, keywordCoverage, textMentions } from "./keywords.service.js";

/** Weight of the deterministic keyword coverage in the final score. */
const COVERAGE_WEIGHT = 0.3;

export function inputHash(resume: string, jd: string) {
  const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
  return createHash("sha256").update(`${PROMPT_VERSION}\n${GEMINI_MODEL}\n${norm(resume)}\n---\n${norm(jd)}`).digest("hex");
}

/**
 * Guards against the mistakes we saw the model make (see README → "Where the AI got it wrong"):
 *  - "matched" keywords that aren't in the resume at all  → moved to missing
 *  - the same keyword in both matched and missing         → kept only in matched
 *  - an overall score that ignores the keyword evidence   → blended with real keyword coverage
 *  - "improved" bullets with numbers the candidate never wrote → flagged needsReview
 *  - "improved" bullets that slip in skills from the JD the resume never mentions → flagged needsReview
 *  - "original" bullets that aren't actually in the resume → dropped
 */
export function reconcileAnalysis(ai: AiAnalysis, resume: string, jd: string): AnalysisResult {
  const verifiedMatched = ai.matchedKeywords.filter((k) => textMentions(resume, k));
  const hallucinated = ai.matchedKeywords.filter((k) => !verifiedMatched.includes(k));
  const matchedLower = new Set(verifiedMatched.map((k) => k.toLowerCase()));
  const missing = [...ai.missingKeywords, ...hallucinated].filter((k) => !matchedLower.has(k.toLowerCase()));

  const coverage = keywordCoverage(resume, jd).coverage;
  const score = Math.round(ai.score * (1 - COVERAGE_WEIGHT) + coverage * COVERAGE_WEIGHT);

  const resumeNorm = resume.replace(/\s+/g, " ").toLowerCase();
  const resumeNumbers = new Set(resume.match(/\d+(\.\d+)?/g) ?? []);
  const bulletRewrites = ai.bulletRewrites
    .filter((b) => resumeNorm.includes(b.original.replace(/\s+/g, " ").toLowerCase().slice(0, 40)))
    .map((b) => {
      const reviewNotes: string[] = [];
      const newNumbers = (b.improved.match(/\d+(\.\d+)?/g) ?? []).filter((n) => !resumeNumbers.has(n));
      if (newNumbers.length) reviewNotes.push(`Uses numbers that aren't in your resume (${newNumbers.join(", ")}). Keep them only if they're accurate.`);
      const newSkills = findTerms(b.improved).filter((k) => !textMentions(resume, k));
      if (newSkills.length) reviewNotes.push(`Mentions ${newSkills.join(", ")}, which your resume doesn't. Only keep it if it's true.`);
      return { ...b, needsReview: reviewNotes.length > 0, reviewNotes };
    });

  return {
    ...ai,
    matchedKeywords: verifiedMatched,
    missingKeywords: [...new Set(missing)],
    score,
    scoreBreakdown: { ai: ai.score, keywordCoverage: coverage },
    bulletRewrites,
  };
}

type CreateInput = { userId: string; resumeText: string; resumeFileName: string; resumePages?: number | null; jobDescription: string; jobTitle?: string };

export async function createAnalysis(input: CreateInput): Promise<AnalysisDoc> {
  const { resumeText, jobDescription } = input;
  const hash = inputHash(resumeText, jobDescription);

  let ai: AiAnalysis;
  let meta: AiSource;
  let cached = false;

  const hit = await AnalysisCacheModel.findOne({ hash }).lean();
  const fromCache = hit ? aiAnalysisSchema.safeParse(hit.analysis) : null;
  if (hit && fromCache?.success) {
    ai = fromCache.data;
    meta = { source: "gemini", model: hit.model };
    cached = true;
  } else {
    const res = await analyzeResume(resumeText, jobDescription, input.jobTitle);
    ai = res.analysis;
    meta = res.source === "gemini" ? { source: "gemini", model: res.model } : { source: "mock", mockReason: res.mockReason };
    // Only real AI output is cached; mock results should be replaced once quota is back.
    if (res.source === "gemini") {
      await AnalysisCacheModel.updateOne({ hash }, { $set: { analysis: ai, model: res.model, createdAt: new Date() } }, { upsert: true });
    }
  }

  const result = reconcileAnalysis(ai, resumeText, jobDescription);
  return AnalysisModel.create({
    userId: input.userId,
    jobTitle: (input.jobTitle || result.jobTitle || "Untitled role").slice(0, 120),
    company: result.company.slice(0, 120),
    jobDescription,
    resumeFileName: input.resumeFileName,
    resumeText,
    resumePages: input.resumePages ?? null,
    score: result.score,
    result,
    source: meta.source,
    mockReason: meta.source === "mock" ? meta.mockReason : null,
    model: meta.source === "gemini" ? meta.model : null,
    cached,
    inputHash: hash,
  });
}
