import { Schema, Types, model, type HydratedDocument } from "mongoose";

/**
 * A user's handles on coding platforms, plus a per-platform cache of the public stats we fetched
 * for them (6 hours for successful lookups), so the GitHub / Codeforces APIs aren't called on every visit.
 */
export const CODING_PLATFORMS = ["github", "codeforces", "leetcode", "hackerrank", "codechef"] as const;
export type CodingPlatform = (typeof CODING_PLATFORMS)[number];
export type CodingHandles = Record<CodingPlatform, string>;

/** Cached result of one platform lookup. `data` is the normalised stats object for that platform. */
export type CachedStats = { handle: string; status: string; data: unknown; message: string | null; fetchedAt: Date };

const codingProfileSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, unique: true },
    ...Object.fromEntries(CODING_PLATFORMS.map((p) => [p, { type: String, default: "", trim: true, maxlength: 40 }])),
    /** { github?: CachedStats, codeforces?: CachedStats } */
    statsCache: { type: Schema.Types.Mixed, default: () => ({}) },
  },
  { timestamps: true, minimize: false },
);

export type CodingProfile = CodingHandles & {
  userId: Types.ObjectId;
  statsCache: Partial<Record<CodingPlatform, CachedStats>>;
  createdAt: Date;
  updatedAt: Date;
};
export type CodingProfileDoc = HydratedDocument<CodingProfile>;
export const CodingProfileModel = model<CodingProfile>("CodingProfile", codingProfileSchema);

export function handlesOf(p: Partial<CodingHandles> | null | undefined): CodingHandles {
  return Object.fromEntries(CODING_PLATFORMS.map((k) => [k, p?.[k] ?? ""])) as CodingHandles;
}
