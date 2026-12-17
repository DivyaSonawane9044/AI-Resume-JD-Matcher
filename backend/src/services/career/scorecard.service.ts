/**
 * One summary of the user's own, real data. Anything the user hasn't done yet is null
 * (the UI shows "not taken yet" with a link). No comparisons with other users.
 */
import { Types } from "mongoose";
import { AnalysisModel } from "../../models/Analysis.js";
import { ProfileModel } from "../../models/Profile.js";
import { InterviewSessionModel } from "../../models/career/InterviewSession.js";
import { PersonalityResultModel } from "../../models/career/PersonalityResult.js";
import { QuizAttemptModel } from "../../models/career/QuizAttempt.js";
import { runAtsChecks } from "../ats.js";
import { computeCompleteness, type CompletenessInput } from "../profile.service.js";
import { computeQuestStats } from "./quest.service.js";
import { describeScores } from "./personality.service.js";
import type { WorkStyleDimension } from "../../data/career/personalityItems.js";

export async function loadQuestStats(userId: string) {
  const attempts = await QuizAttemptModel.find({ userId: new Types.ObjectId(userId), submittedAt: { $ne: null } })
    .sort({ submittedAt: -1 })
    .limit(500)
    .select("track score submittedAt topicBreakdown")
    .lean();
  return computeQuestStats(
    attempts.map((a) => ({ track: a.track, score: a.score ?? null, submittedAt: a.submittedAt ?? null, topicBreakdown: a.topicBreakdown ?? [] })),
  );
}

export async function buildScorecard(userId: string) {
  const uid = new Types.ObjectId(userId);
  const [quests, personality, analysis, interviews, profile] = await Promise.all([
    loadQuestStats(userId),
    PersonalityResultModel.findOne({ userId: uid }).lean(),
    AnalysisModel.findOne({ userId: uid }).sort({ createdAt: -1 }).select("jobTitle score resumeText resumePages source mockReason createdAt").lean(),
    InterviewSessionModel.find({ userId: uid }).sort({ updatedAt: -1 }).limit(50).select("jobTitle readiness status updatedAt answers.questionId").lean(),
    ProfileModel.findOne({ userId: uid }).lean(),
  ]);

  const personalitySummary = personality
    ? (() => {
        const report = describeScores(personality.scores.map((s) => ({ dimension: s.dimension as WorkStyleDimension, score: s.score })));
        return { takenAt: personality.takenAt, dimensions: report.dimensions, summary: report.summary };
      })()
    : null;

  const resume = analysis
    ? {
        analysisId: String(analysis._id),
        jobTitle: analysis.jobTitle,
        matchScore: analysis.score,
        atsScore: runAtsChecks(analysis.resumeText, analysis.resumePages).summary.score,
        source: analysis.source,
        mockReason: analysis.mockReason ?? null,
        createdAt: analysis.createdAt,
      }
    : null;

  const answered = interviews.filter((s) => (s.answers?.length ?? 0) > 0);
  const latest = answered[0];
  const interview = latest
    ? {
        sessionId: String(latest._id),
        jobTitle: latest.jobTitle,
        readiness: latest.readiness,
        status: latest.status,
        best: Math.max(...answered.map((s) => s.readiness)),
        sessions: answered.length,
        updatedAt: latest.updatedAt,
      }
    : null;

  const completeness = profile ? computeCompleteness(profile as unknown as CompletenessInput) : null;

  return {
    quests,
    personality: personalitySummary,
    resume,
    interview,
    profile: completeness ? { completeness: completeness.score, nextSteps: completeness.missing.slice(0, 3).map((m) => m.label) } : null,
    generatedAt: new Date(),
  };
}
export type Scorecard = Awaited<ReturnType<typeof buildScorecard>>;
