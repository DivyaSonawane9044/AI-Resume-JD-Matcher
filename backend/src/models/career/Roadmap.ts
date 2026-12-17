import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from "mongoose";

/** A week-by-week learning plan for the skills the user keeps missing in job descriptions. */
export const SKILL_STATUSES = ["todo", "learning", "learned"] as const;
export type SkillStatus = (typeof SKILL_STATUSES)[number];
export const RESOURCE_TYPES = ["docs", "course", "video", "practice"] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

const resourceSchema = new Schema(
  {
    title: { type: String, required: true, maxlength: 160 },
    url: { type: String, required: true, maxlength: 500 },
    type: { type: String, enum: RESOURCE_TYPES, required: true },
    free: { type: Boolean, default: true },
  },
  { _id: false },
);

const weekSchema = new Schema(
  {
    week: { type: Number, required: true, min: 1 },
    focus: { type: String, required: true, maxlength: 200 },
    tasks: { type: [String], default: [] },
    resources: { type: [resourceSchema], default: [] },
  },
  { _id: false },
);

const skillSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    frequency: { type: Number, default: 0 },
    status: { type: String, enum: SKILL_STATUSES, default: "todo" },
    weekPlan: { type: [weekSchema], default: [] },
  },
  { _id: false },
);

const roadmapSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    targetRole: { type: String, required: true, trim: true, maxlength: 120 },
    hoursPerWeek: { type: Number, default: 6, min: 1, max: 40 },
    skills: { type: [skillSchema], default: [] },
    source: { type: String, enum: ["gemini", "mock"], required: true },
    mockReason: { type: String, enum: ["no_key", "rate_limited", "ai_error", null], default: null },
  },
  { timestamps: true },
);

roadmapSchema.index({ userId: 1, createdAt: -1 });

export type Roadmap = InferSchemaType<typeof roadmapSchema>;
export type RoadmapDoc = HydratedDocument<Roadmap>;
export const RoadmapModel = model("Roadmap", roadmapSchema);

export function toRoadmapDTO(r: RoadmapDoc) {
  return {
    id: r.id as string,
    targetRole: r.targetRole,
    hoursPerWeek: r.hoursPerWeek,
    skills: r.skills.map((s) => ({
      name: s.name,
      frequency: s.frequency,
      status: s.status as SkillStatus,
      weekPlan: s.weekPlan.map((w) => ({
        week: w.week,
        focus: w.focus,
        tasks: [...w.tasks],
        resources: w.resources.map((res) => ({ title: res.title, url: res.url, type: res.type as ResourceType, free: true as const })),
      })),
    })),
    source: r.source as "gemini" | "mock",
    mockReason: r.mockReason ?? null,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}
export type RoadmapDTO = ReturnType<typeof toRoadmapDTO>;
