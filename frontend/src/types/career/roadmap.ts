import type { MockReason } from "../api";

export type SkillStatus = "todo" | "learning" | "learned";

export type SkillGap = {
  name: string;
  frequency: number;
  score: number;
  lastSeen: string | null;
  analyses: { id: string; jobTitle: string }[];
};

export type GapsResponse = { gaps: SkillGap[]; analysesCount: number; learned: string[] };

export type LearningResource = { title: string; url: string; type: "docs" | "course" | "video" | "practice"; free: true };

export type RoadmapWeek = { week: number; focus: string; tasks: string[]; resources: LearningResource[] };

export type RoadmapSkill = { name: string; frequency: number; status: SkillStatus; weekPlan: RoadmapWeek[] };

export type Roadmap = {
  id: string;
  targetRole: string;
  hoursPerWeek: number;
  skills: RoadmapSkill[];
  source: "gemini" | "mock";
  mockReason: MockReason | null;
  createdAt: string;
  updatedAt: string;
};

export type ImprovedAnalysis = { id: string; jobTitle: string; score: number };
