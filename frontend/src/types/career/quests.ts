export type QuestTrack = "aptitude" | "communication" | "management" | "engineering" | "custom";
export type QuizDifficulty = "easy" | "medium" | "hard" | "mixed";
export type QuizSourceRequest = "bank" | "ai";
export type QuizSource = "bank" | "gemini" | "mock";
export type QuizMockReason = "no_key" | "rate_limited" | "ai_error";

export type StartQuestInput = {
  track: QuestTrack;
  topic?: string;
  difficulty: QuizDifficulty;
  count: number;
  source: QuizSourceRequest;
};

/** Before submit the server never sends answerIndex/explanation. */
export type QuizQuestion = {
  id: string;
  text: string;
  options: string[];
  topic: string;
  answerIndex?: number;
  explanation?: string;
  choiceIndex?: number | null;
  correct?: boolean;
};

export type TopicScore = { topic: string; correct: number; total: number };

export type QuizAttempt = {
  id: string;
  track: QuestTrack;
  topic: string;
  difficulty: QuizDifficulty;
  status: "in_progress" | "submitted";
  requestedSource: QuizSourceRequest;
  source: QuizSource;
  mockReason: QuizMockReason | null;
  note: string;
  timeLimitSec: number;
  remainingSec: number;
  startedAt: string;
  submittedAt: string | null;
  total: number;
  questions: QuizQuestion[];
  result: { score: number; correct: number; total: number; durationSec: number; topicBreakdown: TopicScore[] } | null;
};

export type QuizHistoryItem = {
  id: string;
  track: QuestTrack;
  label: string;
  topic: string;
  difficulty: QuizDifficulty;
  status: "submitted" | "in_progress" | "expired";
  score: number | null;
  correct: number | null;
  total: number;
  durationSec: number | null;
  startedAt: string;
  submittedAt: string | null;
  requestedSource: QuizSourceRequest;
  source: QuizSource;
  mockReason: QuizMockReason | null;
};

export type TrackStats = { track: QuestTrack; label: string; attempts: number; best: number | null; average: number | null; lastAt: string | null };
export type TopicStat = { topic: string; track: QuestTrack; correct: number; total: number; accuracy: number };
export type QuestStats = { totalAttempts: number; tracks: TrackStats[]; weakTopics: TopicStat[]; strongTopics: TopicStat[] };

/* ─── Personality ─────────────────────────────────────────────────────────── */

export type WorkStyleDimension = "openness" | "organisation" | "collaboration" | "drive" | "composure";
export type PersonalityItem = { id: string; text: string };
export type DimensionScore = { dimension: WorkStyleDimension; label: string; score: number; band: "high" | "mid" | "low" };
export type PersonalityResult = {
  dimensions: DimensionScore[];
  strengths: string[];
  watchOuts: string[];
  environments: string[];
  summary: string;
  takenAt: string;
  disclaimer: string;
};

/* ─── Scorecard ───────────────────────────────────────────────────────────── */

export type Scorecard = {
  quests: QuestStats;
  personality: { takenAt: string; dimensions: DimensionScore[]; summary: string } | null;
  resume: {
    analysisId: string;
    jobTitle: string;
    matchScore: number;
    atsScore: number;
    source: "gemini" | "mock";
    mockReason: string | null;
    createdAt: string;
  } | null;
  interview: {
    sessionId: string;
    jobTitle: string;
    readiness: number;
    status: "active" | "completed";
    best: number;
    sessions: number;
    updatedAt: string;
  } | null;
  profile: { completeness: number; nextSteps: string[] } | null;
  generatedAt: string;
};
