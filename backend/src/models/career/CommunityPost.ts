import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from "mongoose";

/**
 * A discussion post on the Community board. Written by one of this app's users (never seeded).
 * `userId` is the author, so the privacy export/delete in services/career/privacy.service.ts covers it.
 */
export const COMMUNITY_TAGS = [
  "resume",
  "interview",
  "jobs",
  "referrals",
  "salary",
  "learning",
  "career-switch",
  "internships",
  "general",
] as const;
export type CommunityTag = (typeof COMMUNITY_TAGS)[number];

/** Distinct reports that hide a post or comment until a person reviews it. */
export const AUTO_HIDE_REPORTS = 3;

export const COMMUNITY_LIMITS = {
  titleMin: 5,
  titleMax: 140,
  bodyMin: 10,
  bodyMax: 5000,
  commentMax: 2000,
  tagsMax: 5,
  reasonMax: 300,
} as const;

export const reportSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true },
    reason: { type: String, required: true, trim: true, maxlength: COMMUNITY_LIMITS.reasonMax },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const communityPostSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    /** Snapshot at posting time ("Priya S."): later name changes don't rewrite history. */
    authorName: { type: String, required: true, trim: true, maxlength: 80 },
    title: { type: String, required: true, trim: true, minlength: COMMUNITY_LIMITS.titleMin, maxlength: COMMUNITY_LIMITS.titleMax },
    /** Markdown-lite (bold, lists, paragraphs). Rendered with the safe <Markdown> component, never as HTML. */
    body: { type: String, required: true, trim: true, minlength: COMMUNITY_LIMITS.bodyMin, maxlength: COMMUNITY_LIMITS.bodyMax },
    tags: { type: [{ type: String, enum: COMMUNITY_TAGS }], default: [] },
    upvotes: { type: [{ type: Types.ObjectId, ref: "User" }], default: [] },
    /** Denormalised length of `upvotes`, so "top" can sort and paginate on an index. */
    upvoteCount: { type: Number, default: 0 },
    commentCount: { type: Number, default: 0 },
    reports: { type: [reportSchema], default: [] },
    hidden: { type: Boolean, default: false },
    pinned: { type: Boolean, default: false },
    editedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

communityPostSchema.index({ hidden: 1, _id: -1 });
communityPostSchema.index({ hidden: 1, upvoteCount: -1, _id: -1 });
communityPostSchema.index({ hidden: 1, tags: 1, _id: -1 });

export type CommunityPost = InferSchemaType<typeof communityPostSchema>;
export type CommunityPostDoc = HydratedDocument<CommunityPost>;
export const CommunityPostModel = model("CommunityPost", communityPostSchema);
