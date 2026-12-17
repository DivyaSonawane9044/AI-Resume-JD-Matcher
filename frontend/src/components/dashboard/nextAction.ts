import type { AnalysisStats, AnalysisSummary } from "../../types/api";

export type NextActionId = "first-analysis" | "fix-ats" | "improve-match" | "close-gap" | "try-another";

export type NextAction = {
  id: NextActionId;
  title: string;
  description: string;
  /** Where the call to action goes. */
  to: string;
  cta: string;
};

/** A keyword missing from at least this many analyses counts as a recurring gap. */
export const RECURRING_GAP_MIN = 2;

type Latest = { id: string; score: number; jobTitle: string; missingCount?: number };

function latestAnalysis(stats: AnalysisStats | undefined, analyses: AnalysisSummary[] | undefined): Latest | undefined {
  if (analyses?.length) {
    return analyses.reduce((a, b) => (new Date(b.createdAt).getTime() > new Date(a.createdAt).getTime() ? b : a));
  }
  return stats?.trend.at(-1); // trend is oldest → newest
}

/**
 * The single most useful thing to do next, derived only from real analysis data:
 *  1. no analyses yet                → run the first one
 *  2. latest score < 50              → its ATS format check (/analysis/:id?tab=ats)
 *  3. latest score 50–74             → its keyword gaps and bullet rewrites (/analysis/:id)
 *  4. strong latest, recurring gap   → add that keyword, then re-run
 *  5. otherwise                      → try the next role
 */
export function getNextAction(stats: AnalysisStats | undefined, analyses: AnalysisSummary[] | undefined): NextAction {
  const count = Math.max(stats?.count ?? 0, analyses?.length ?? 0);
  const latest = latestAnalysis(stats, analyses);

  if (count === 0 || !latest) {
    return {
      id: "first-analysis",
      title: "Run your first analysis",
      description: "Upload your resume and paste a job description to get your match score, ATS check and bullet rewrites.",
      to: "/analyze",
      cta: "Start analysis",
    };
  }

  if (latest.score < 50) {
    return {
      id: "fix-ats",
      title: "Fix the ATS issues in your latest resume",
      description: `Your match for ${latest.jobTitle} scored ${latest.score}. Start with the ATS format check so recruiters' systems can read your resume.`,
      to: `/analysis/${latest.id}?tab=ats`,
      cta: "Open ATS check",
    };
  }

  if (latest.score < 75) {
    const gaps = latest.missingCount ? ` and ${latest.missingCount} missing keyword${latest.missingCount === 1 ? "" : "s"}` : "";
    return {
      id: "improve-match",
      title: `Push your ${latest.jobTitle} match past 75`,
      description: `It scored ${latest.score}${gaps}. Apply the suggested bullet rewrites and close the keyword gaps.`,
      to: `/analysis/${latest.id}`,
      cta: "Review suggestions",
    };
  }

  const gap = stats?.topMissing[0];
  if (gap && gap.count >= RECURRING_GAP_MIN) {
    return {
      id: "close-gap",
      title: `Add “${gap.keyword}” to your resume`,
      description: `It's missing from ${gap.count} of your ${count} analyses. If you have the skill, add it and re-run an analysis.`,
      to: "/analyze",
      cta: "Run a new analysis",
    };
  }

  return {
    id: "try-another",
    title: "Strong match! Try your next role",
    description: `Your latest analysis scored ${latest.score}. Check your resume against another job you're interested in.`,
    to: "/analyze",
    cta: "Analyse another job",
  };
}
