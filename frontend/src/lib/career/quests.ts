import { Calculator, Cpu, MessageSquareText, Sparkles, Target, type LucideIcon } from "lucide-react";
import type { QuestTrack, QuizDifficulty } from "../../types/career/quests";

export type TrackMeta = { track: QuestTrack; title: string; short: string; description: string; icon: LucideIcon; topics: string[] };

/** Topics mirror backend/src/data/career/questionBanks.ts (TRACK_TOPICS). */
export const TRACKS: TrackMeta[] = [
  {
    track: "aptitude",
    title: "Aptitude Quest",
    short: "Aptitude",
    description: "Quant, logical reasoning and data interpretation, like campus placement tests.",
    icon: Calculator,
    topics: ["Quantitative", "Logical reasoning", "Data interpretation"],
  },
  {
    track: "communication",
    title: "Communication Quest",
    short: "Communication",
    description: "Business grammar, email etiquette and reading comprehension.",
    icon: MessageSquareText,
    topics: ["Grammar", "Email etiquette", "Reading comprehension"],
  },
  {
    track: "management",
    title: "Management Quest",
    short: "Management",
    description: "Prioritisation, stakeholders, and basic finance and product sense.",
    icon: Target,
    topics: ["Prioritisation", "Stakeholder management", "Finance & product sense"],
  },
  {
    track: "engineering",
    title: "Engineering Quest",
    short: "Engineering",
    description: "CS fundamentals: DSA, operating systems, DBMS, networks, OOP and web.",
    icon: Cpu,
    topics: ["Data structures & algorithms", "Operating systems", "DBMS", "Computer networks", "OOP", "Web"],
  },
];

export const CUSTOM_TRACK: TrackMeta = {
  track: "custom",
  title: "Custom Quest",
  short: "Custom",
  description: "Any topic you choose, written by AI.",
  icon: Sparkles,
  topics: [],
};

export const ALL_TRACKS = [...TRACKS, CUSTOM_TRACK];
export const trackMeta = (t: QuestTrack) => ALL_TRACKS.find((x) => x.track === t) ?? CUSTOM_TRACK;
export const isQuestTrack = (v: string | null): v is QuestTrack => !!v && ALL_TRACKS.some((t) => t.track === v);

export const DIFFICULTY_LABELS: Record<QuizDifficulty, string> = { mixed: "Mixed", easy: "Easy", medium: "Medium", hard: "Hard" };
export const COUNT_OPTIONS = [5, 10, 15, 20] as const;
export const SECONDS_PER_QUESTION = 75;

/** "4:05" for the visible timer. */
export function formatClock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** "4 min 5 s" for screen readers and summaries. */
export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (!m) return `${r} s`;
  return r ? `${m} min ${r} s` : `${m} min`;
}

/**
 * Remaining-time checkpoints that are announced to screen readers (politely), instead of every second.
 * Returns the message when `remaining` has just crossed one of them, else null.
 */
const CHECKPOINTS = [300, 120, 60, 30, 10];
export function timerAnnouncement(prev: number, remaining: number): string | null {
  const hit = CHECKPOINTS.find((c) => prev > c && remaining <= c);
  if (hit === undefined) return null;
  return hit >= 60 ? `${hit / 60} minute${hit === 60 ? "" : "s"} left.` : `${hit} seconds left.`;
}

/** Divya's quiz reaction: happy at 75%+, encouraging under 50%. */
export function quizMessage(score: number): string {
  if (score >= 75) return "Brilliant work. You clearly know this material.";
  if (score >= 50) return "Solid effort. Review the explanations below to lock in the rest.";
  return "Every expert started here. Read through the explanations, then try again. You'll improve fast.";
}

export const LIKERT = [
  { value: 1, label: "Strongly disagree" },
  { value: 2, label: "Disagree" },
  { value: 3, label: "Neutral" },
  { value: 4, label: "Agree" },
  { value: 5, label: "Strongly agree" },
] as const;

export const PERSONALITY_DISCLAIMER = "A self-reflection tool, not a psychological or clinical assessment.";
