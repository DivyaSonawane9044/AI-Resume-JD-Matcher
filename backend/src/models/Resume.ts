import { Schema, Types, model, type HydratedDocument } from "mongoose";
import {
  CREATED_FROM,
  FONT_FAMILIES,
  PAGE_MODES,
  PAPER_SIZES,
  PHOTO_SHAPES,
  SPACINGS,
  type ResumePhoto,
  type ResumeSection,
  type ResumeTheme,
} from "../schemas/resume.schema.js";
import { TEMPLATE_IDS } from "../services/resume/templates.js";

/*
 * A resume built in the studio. Input is validated by Zod (schemas/resume.schema.ts) before it
 * reaches Mongoose, so `sections` (a discriminated union per section type) is stored as Mixed.
 * The photo itself is never stored here: it is always read from the user's Profile.
 */
const resumeSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    targetRole: { type: String, default: "", trim: true, maxlength: 120 },
    templateId: { type: String, enum: TEMPLATE_IDS, required: true },
    theme: {
      accent: { type: String, required: true, match: /^#[0-9a-fA-F]{6}$/ },
      font: { type: String, enum: FONT_FAMILIES, required: true },
      fontScale: { type: Number, default: 1, min: 0.85, max: 1.15 },
      spacing: { type: String, enum: SPACINGS, default: "normal" },
      pageMode: { type: String, enum: PAGE_MODES, default: "one" },
      paperSize: { type: String, enum: PAPER_SIZES, default: "a4" },
    },
    photo: {
      show: { type: Boolean, default: false },
      shape: { type: String, enum: PHOTO_SHAPES, default: "circle" },
    },
    sections: { type: [Schema.Types.Mixed], default: [] },

    // Version lineage
    parentId: { type: Types.ObjectId, ref: "Resume", default: null },
    /** The first resume of the lineage (null for the original itself). */
    rootId: { type: Types.ObjectId, ref: "Resume", default: null },
    versionLabel: { type: String, default: "v1", maxlength: 80 },
    jobId: { type: String, default: null, maxlength: 80 },
    jobTitle: { type: String, default: null, maxlength: 120 },
    createdFrom: { type: String, enum: CREATED_FROM, required: true },

    /** Analyses run with this resume ("resume performance"), newest last. */
    analysisIds: { type: [{ type: Types.ObjectId, ref: "Analysis" }], default: [] },
  },
  { timestamps: true, minimize: false },
);

resumeSchema.index({ userId: 1, updatedAt: -1 });

export type Resume = {
  userId: Types.ObjectId;
  title: string;
  targetRole: string;
  templateId: (typeof TEMPLATE_IDS)[number];
  theme: ResumeTheme;
  photo: ResumePhoto;
  sections: ResumeSection[];
  parentId: Types.ObjectId | null;
  rootId: Types.ObjectId | null;
  versionLabel: string;
  jobId: string | null;
  jobTitle: string | null;
  createdFrom: (typeof CREATED_FROM)[number];
  analysisIds: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
};
export type ResumeDoc = HydratedDocument<Resume>;
export const ResumeModel = model<Resume>("Resume", resumeSchema);

/** The only resume shape ever sent to the client. */
export function toResumeDTO(r: ResumeDoc) {
  const o = r.toObject() as Resume & { _id: Types.ObjectId };
  return {
    id: String(o._id),
    title: o.title,
    targetRole: o.targetRole,
    templateId: o.templateId,
    theme: { accent: o.theme.accent, font: o.theme.font, fontScale: o.theme.fontScale, spacing: o.theme.spacing, pageMode: o.theme.pageMode, paperSize: o.theme.paperSize },
    photo: { show: o.photo.show, shape: o.photo.shape },
    sections: o.sections,
    parentId: o.parentId ? String(o.parentId) : null,
    rootId: o.rootId ? String(o.rootId) : null,
    versionLabel: o.versionLabel,
    jobId: o.jobId ?? null,
    jobTitle: o.jobTitle ?? null,
    createdFrom: o.createdFrom,
    analysisIds: (o.analysisIds ?? []).map(String),
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}
export type ResumeDTO = ReturnType<typeof toResumeDTO>;
