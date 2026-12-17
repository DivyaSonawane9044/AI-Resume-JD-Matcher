/** Mirrors backend models/career/Application.ts (toApplicationDTO) and services/career/applicationStats.ts. */
export const APPLICATION_STAGES = ["saved", "applied", "test", "interview", "offer", "rejected"] as const;
export type ApplicationStage = (typeof APPLICATION_STAGES)[number];

export const STAGE_LABELS: Record<ApplicationStage, string> = {
  saved: "Saved",
  applied: "Applied",
  test: "Test",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
};

export type Application = {
  id: string;
  title: string;
  company: string;
  location: string;
  jobUrl: string;
  jobId: string | null;
  source: string;
  platform: string;
  analysisId: string | null;
  stage: ApplicationStage;
  stageChangedAt: string;
  appliedAt: string | null;
  repliedAt: string | null;
  salary: { min: number | null; max: number | null; currency: string };
  notes: string;
  reminderAt: string | null;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
};

/** Body for POST /applications. */
export type ApplicationInput = {
  title: string;
  company: string;
  location?: string;
  jobUrl?: string;
  jobId?: string | null;
  source?: string;
  platform?: string;
  stage?: ApplicationStage;
  salary?: { min?: number | null; max?: number | null; currency?: string };
  notes?: string;
  reminderAt?: string | null;
};

/** Body for PATCH /applications/:id (any subset). */
export type ApplicationPatch = Partial<Omit<ApplicationInput, "jobId" | "source">> & { archived?: boolean };

export type PlatformStat = { platform: string; applied: number; replied: number; replyRate: number };

export type ApplicationStats = {
  total: number;
  funnel: { stage: ApplicationStage; count: number }[];
  applied: number;
  replied: number;
  /** Percent, 0–100. */
  responseRate: number;
  platforms: PlatformStat[];
  avgDaysToReply: number | null;
  upcomingReminders: { id: string; title: string; company: string; stage: ApplicationStage; reminderAt: string }[];
};

export type WeekNumbers = {
  applicationsSent: number;
  replies: number;
  stageMoves: number;
  analysesRun: number;
  avgScore: number | null;
};

export type NextAction = {
  kind: "reminder" | "follow_up" | "platform" | "apply" | "analyse" | "save";
  title: string;
  detail: string;
  applicationId?: string;
};

export type WeeklyReport = {
  range: { from: string; to: string; previousFrom: string };
  current: WeekNumbers;
  previous: WeekNumbers;
  nextActions: NextAction[];
};
