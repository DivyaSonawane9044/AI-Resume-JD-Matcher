export type HealthResponse = {
  status: "ok" | "degraded";
  uptime: number;
  db: "connected" | "connecting" | "disconnected";
  aiMode: "live" | "mock";
  timestamp: string;
};

export type User = {
  id: string;
  name: string;
  email: string;
  theme: "light" | "dark" | null;
  isDemo: boolean;
  createdAt: string;
};

export type MockReason = "no_key" | "rate_limited" | "ai_error" | "sample";

export type SectionFeedback = { score: number; feedback: string; strengths: string[]; improvements: string[] };

export type BulletRewrite = { original: string; improved: string; reason: string; needsReview: boolean; reviewNotes: string[] };

export type AnalysisResult = {
  jobTitle: string;
  company: string;
  summary: string;
  score: number;
  scoreBreakdown: { ai: number; keywordCoverage: number };
  matchedKeywords: string[];
  missingKeywords: string[];
  sections: { skills: SectionFeedback; experience: SectionFeedback; projects: SectionFeedback };
  bulletRewrites: BulletRewrite[];
};

export type Analysis = {
  id: string;
  jobTitle: string;
  company: string;
  jobDescription: string;
  resumeFileName: string;
  score: number;
  result: AnalysisResult;
  source: "gemini" | "mock";
  mockReason: MockReason | null;
  model: string | null;
  cached: boolean;
  createdAt: string;
};

export type AnalysisSummary = {
  id: string;
  jobTitle: string;
  company: string;
  score: number;
  source: "gemini" | "mock";
  mockReason: MockReason | null;
  resumeFileName: string;
  matchedCount: number;
  missingCount: number;
  createdAt: string;
};

export type AnalysisStats = {
  count: number;
  average: number;
  best: number;
  trend: { id: string; score: number; jobTitle: string; createdAt: string }[];
  topMissing: { keyword: string; count: number }[];
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  source: "gemini" | "mock" | null;
  createdAt: string;
  /** Client-only: true while the reply is still streaming in. */
  streaming?: boolean;
};

export type AtsStatus = "pass" | "warn" | "fail";

export type AtsCheck = {
  id: string;
  category: "Contact" | "Structure" | "Content" | "Formatting";
  label: string;
  status: AtsStatus;
  reason: string;
  fix: string;
  details?: string[];
};

export type AtsReport = {
  checks: AtsCheck[];
  summary: { pass: number; warn: number; fail: number; total: number; score: number };
};
