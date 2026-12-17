/** Mirrors backend models/career/VideoResume.ts (toVideoResumeDTO). */
export const VIDEO_LIMITS = { maxPerUser: 3, maxBytes: 40 * 1024 * 1024, minSec: 30, maxSec: 120, title: 80, transcript: 10_000 } as const;

export type VideoVisibility = "private" | "link";

export type VideoFeedback = {
  summary: string;
  hook: { score: number; comment: string };
  clarity: { score: number; comment: string };
  pace: { wordsPerMinute: number | null; verdict: "slow" | "good" | "fast" | "unknown"; comment: string };
  fillerWords: { total: number; counts: { word: string; count: number }[] };
  confidenceTips: string[];
  suggestedScript: string;
  source: "gemini" | "mock";
  generatedAt: string;
};

export type VideoResume = {
  id: string;
  title: string;
  mimeType: "video/webm" | "video/mp4";
  size: number;
  durationSec: number | null;
  transcript: string;
  feedback: VideoFeedback | null;
  isPrimary: boolean;
  visibility: VideoVisibility;
  streamPath: string;
  sharePath: string | null;
  createdAt: string;
  updatedAt: string;
};

export type VideoResumePatch = Partial<Pick<VideoResume, "title" | "isPrimary" | "visibility" | "transcript">>;

export type VideoUpload = { blob: Blob; filename: string; title?: string; transcript?: string; durationSec?: number | null };
