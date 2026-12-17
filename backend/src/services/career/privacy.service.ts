/**
 * Data export and erasure for one user (India DPDP Act style: access + erasure).
 *
 * Works generically: every registered Mongoose model with a `userId` path is treated as
 * user-owned data, so models added later (Profile, Resume, JobListing, …) are covered
 * automatically as long as they store `userId`. Cache collections (keyed by hash,
 * no userId) are never touched.
 */
import mongoose, { type Model } from "mongoose";
// Side-effect imports: make sure the core models are registered even if no route imported them yet.
import "../../models/User.js";
import "../../models/Analysis.js";
import "../../models/ChatMessage.js";
import "../../models/career/Application.js";
import "../../models/career/VideoResume.js";
import "../../models/career/Document.js";
import "../../models/career/CommunityPost.js";
import "../../models/career/CommunityComment.js";
import "../../models/career/MentorProfile.js";
import "../../models/career/MentorBooking.js";
import "../../models/career/CareerEvent.js";
import "../../models/career/PositionReport.js";
import "../../models/career/QuizAttempt.js";
import "../../models/career/PersonalityResult.js";
import "../../models/career/CodeSubmission.js";
import "../../models/career/CodeSnippet.js";
import "../../models/career/CodingProfile.js";

/** Friendly names for the "Your data" page. Unknown models fall back to their model name. */
const LABELS: Record<string, string> = {
  Analysis: "Resume analyses",
  ChatMessage: "Chat messages with Divya",
  Application: "Tracked job applications",
  VideoResume: "Video resumes",
  Document: "Documents vault",
  CommunityPost: "Community posts",
  CommunityComment: "Community replies",
  MentorProfile: "Mentor profile",
  MentorBooking: "Mentor bookings",
  CareerEvent: "Calendar events",
  PositionReport: "Position AI reports",
  QuizAttempt: "Quest and assessment attempts",
  PersonalityResult: "Personality test result",
  CodeSubmission: "Code Quest submissions",
  CodeSnippet: "Code Lab snippets",
  CodingProfile: "Coding profile handles",
  Portfolio: "Public portfolio settings",
  NotificationPrefs: "Email preferences",
  Profile: "Career profile",
  Resume: "Saved resumes",
  JobListing: "Saved job listings",
};

const isCacheModel = (name: string) => /cache/i.test(name);

/** Every registered model that stores data owned by a user. Sorted for stable output. */
export function userOwnedModels(): Model<unknown>[] {
  return mongoose
    .modelNames()
    .filter((name) => !isCacheModel(name))
    .map((name) => mongoose.model(name) as Model<unknown>)
    .filter((m) => Boolean(m.schema.path("userId")))
    .sort((a, b) => a.modelName.localeCompare(b.modelName));
}

export type DataCount = { model: string; collection: string; label: string; count: number };

export async function summariseUserData(userId: string): Promise<DataCount[]> {
  return Promise.all(
    userOwnedModels().map(async (m) => ({
      model: m.modelName,
      collection: m.collection.collectionName,
      label: LABELS[m.modelName] ?? m.modelName,
      count: await m.countDocuments({ userId }),
    })),
  );
}

/** All documents owned by the user, keyed by collection name. */
export async function collectUserData(userId: string): Promise<Record<string, unknown[]>> {
  const entries = await Promise.all(
    userOwnedModels().map(async (m) => [m.collection.collectionName, await m.find({ userId }).lean()] as const),
  );
  return Object.fromEntries(entries);
}

/** Deletes every user-owned document across all models. Returns deleted counts per collection. */
export async function deleteUserData(userId: string): Promise<Record<string, number>> {
  const entries = await Promise.all(
    userOwnedModels().map(async (m) => [m.collection.collectionName, (await m.deleteMany({ userId })).deletedCount] as const),
  );
  return Object.fromEntries(entries);
}

export const EXPORT_ABOUT = {
  app: "ResumeMatch (AI Resume–JD Matcher)",
  description:
    "Everything ResumeMatch stores about your account: your profile and every record linked to it (analyses, the resume text and job descriptions inside them, chat messages, tracked applications and any other saved data).",
  notIncluded:
    "Your password (stored only as a one-way hash) and the shared AI result cache, which is keyed by a hash of the resume and job description, holds no account identifiers, and expires after 30 days.",
  format: "JSON. Dates are ISO 8601 (UTC). Each key under `data` is a database collection.",
  rights: "You can delete your account and all of this data at any time from the \"Your data\" page.",
};

export function exportFileName(now = new Date()) {
  return `resumematch-export-${now.toISOString().slice(0, 10)}.json`;
}
