/**
 * Loads the facts the milestone engine needs, one small adapter per source.
 *
 * Core sources (Analysis, Profile, Application, InterviewSession, Roadmap) are imported directly.
 * Newer features (quests, code practice, community, mentors, video resume, documents) are looked up
 * at runtime through `mongoose.models`: if a model isn't registered yet its source is `null` and its
 * badges stay locked as "not available". Their documents are read defensively (lean, field by field),
 * so a schema detail we didn't expect can only lose a badge, never invent one.
 */
import mongoose, { Types, type Model } from "mongoose";
import { AnalysisModel } from "../../models/Analysis.js";
import { ProfileModel } from "../../models/Profile.js";
import { ApplicationModel } from "../../models/career/Application.js";
import { InterviewSessionModel } from "../../models/career/InterviewSession.js";
import { RoadmapModel } from "../../models/career/Roadmap.js";
import { computeCompleteness, type CompletenessInput } from "../profile.service.js";
import { logger } from "../../utils/logger.js";
import type { MilestoneFacts } from "./milestones.js";

type Doc = Record<string, unknown>;

/* ─── Defensive field readers ───────────────────────────────────────────────── */

export function readDate(doc: Doc, ...keys: string[]): Date | null {
  for (const k of keys) {
    const v = doc[k];
    if (v instanceof Date && !Number.isNaN(v.getTime())) return v;
    if (typeof v === "string" || typeof v === "number") {
      const d = new Date(v);
      if (!Number.isNaN(d.getTime())) return d;
    }
  }
  return null;
}

export function readNumber(doc: Doc, ...keys: string[]): number | null {
  for (const k of keys) {
    const v = doc[k];
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (Array.isArray(v)) return v.length; // e.g. upvotes stored as a list of user ids
  }
  return null;
}

export function readString(doc: Doc, ...keys: string[]): string {
  for (const k of keys) {
    const v = doc[k];
    if (typeof v === "string" && v.trim()) return v.trim();
    if (v instanceof Types.ObjectId) return String(v);
  }
  return "";
}

const OWNER_PATHS = ["userId", "user", "authorId", "ownerId"] as const;

/** The registered model for `name` and the path that holds its owner, or null if either is missing. */
export function optionalModel(name: string): { model: Model<unknown>; owner: string } | null {
  const model = mongoose.models[name] as Model<unknown> | undefined;
  if (!model) return null;
  const owner = OWNER_PATHS.find((p) => model.schema.path(p));
  return owner ? { model, owner } : null;
}

async function findOwned(name: string, userId: string, limit = 2000): Promise<Doc[] | null> {
  const m = optionalModel(name);
  if (!m) return null;
  try {
    return (await m.model.find({ [m.owner]: new Types.ObjectId(userId) }).sort({ createdAt: 1 }).limit(limit).lean()) as Doc[];
  } catch (err) {
    logger.warn(`milestones: could not read ${name}: ${(err as Error).message}`);
    return null;
  }
}

/* ─── Adapters for the newer collections (exported for tests) ──────────────── */

/**
 * QuizAttempt (models/career/QuizAttempt.ts): `score` is already a 0–100 percentage, set on submit
 * together with `submittedAt`. Unsubmitted (abandoned or in-progress) attempts don't count.
 */
export function adaptQuizAttempts(docs: Doc[]): NonNullable<MilestoneFacts["quizzes"]> {
  return docs.flatMap((d) => {
    const submittedAt = readDate(d, "submittedAt");
    if (!submittedAt) return [];
    const score = readNumber(d, "score");
    const percent = score !== null ? Math.max(0, Math.min(100, score)) : null;
    return [{ createdAt: submittedAt, track: readString(d, "track"), percent }];
  });
}

/** CodeSubmission (models/career/CodeSubmission.ts): `passed` and `total` are test counts; solved = all passed. */
export function adaptCodeSubmissions(docs: Doc[]): NonNullable<MilestoneFacts["codeSubmissions"]> {
  return docs.flatMap((d) => {
    const createdAt = readDate(d, "createdAt");
    const problemId = readString(d, "slug");
    if (!createdAt || !problemId) return [];
    const passed = readNumber(d, "passed");
    const total = readNumber(d, "total");
    return [{ createdAt, problemId, solved: passed !== null && total !== null && total > 0 && passed >= total }];
  });
}

/**
 * Community posts by the user, and the user's comments with their upvote counts. Comments can be
 * embedded in posts (`comments: [{ userId, upvotes, createdAt }]`) or be documents of their own
 * (`type/kind: "comment" | "answer"`, or with a `parentId`).
 */
export function adaptCommunity(
  ownDocs: Doc[],
  postsWithMyComments: Doc[],
  userId: string,
): NonNullable<MilestoneFacts["community"]> {
  const isComment = (d: Doc) => ["comment", "answer", "reply"].includes(readString(d, "type", "kind").toLowerCase()) || d.parentId != null;
  const upvotes = (d: Doc) => readNumber(d, "upvotes", "upvoteCount", "votes", "likes", "helpfulCount") ?? 0;
  const posts = ownDocs.filter((d) => !isComment(d)).flatMap((d) => {
    const createdAt = readDate(d, "createdAt");
    return createdAt ? [{ createdAt }] : [];
  });
  const comments = ownDocs.filter(isComment).flatMap((d) => {
    const createdAt = readDate(d, "createdAt");
    return createdAt ? [{ createdAt, upvotes: upvotes(d) }] : [];
  });
  for (const post of postsWithMyComments) {
    const list = Array.isArray(post.comments) ? (post.comments as Doc[]) : Array.isArray(post.answers) ? (post.answers as Doc[]) : [];
    for (const c of list) {
      if (readString(c, ...OWNER_PATHS) !== userId) continue;
      const createdAt = readDate(c, "createdAt") ?? readDate(post, "createdAt");
      if (createdAt) comments.push({ createdAt, upvotes: upvotes(c) });
    }
  }
  return { posts, comments };
}

export function adaptMentorBookings(docs: Doc[]): NonNullable<MilestoneFacts["mentorSessions"]> {
  return docs.map((d) => ({
    status: readString(d, "status").toLowerCase(),
    completedAt: readDate(d, "completedAt", "endsAt", "scheduledAt", "startsAt", "slot", "updatedAt"),
  }));
}

export function adaptCreated(docs: Doc[]): { createdAt: Date }[] {
  return docs.flatMap((d) => {
    const createdAt = readDate(d, "createdAt", "uploadedAt", "recordedAt");
    return createdAt ? [{ createdAt }] : [];
  });
}

async function loadCommunity(userId: string): Promise<MilestoneFacts["community"]> {
  const m = optionalModel("CommunityPost");
  if (!m) return null;
  const own = (await findOwned("CommunityPost", userId)) ?? [];
  // Replies live in their own collection (models/career/CommunityComment.ts); upvotes is a list of user ids.
  const myComments = ((await findOwned("CommunityComment", userId)) ?? []).map((c) => ({ ...c, type: "comment" }));
  own.push(...myComments);
  let withMyComments: Doc[] = [];
  for (const field of ["comments", "answers"]) {
    if (!m.model.schema.path(`${field}.userId`)) continue;
    try {
      withMyComments = withMyComments.concat(
        (await m.model.find({ [`${field}.userId`]: new Types.ObjectId(userId) }).limit(500).lean()) as Doc[],
      );
    } catch (err) {
      logger.warn(`milestones: could not read CommunityPost ${field}: ${(err as Error).message}`);
    }
  }
  return adaptCommunity(own, withMyComments, userId);
}

const mapOrNull = <T>(docs: Doc[] | null, fn: (d: Doc[]) => T): T | null => (docs ? fn(docs) : null);

/* ─── Everything ────────────────────────────────────────────────────────────── */

export async function loadMilestoneFacts(userId: string): Promise<MilestoneFacts> {
  const uid = new Types.ObjectId(userId);
  const [analyses, profile, applications, interviews, roadmap, quizzes, code, community, mentors, videos, documents] = await Promise.all([
    AnalysisModel.find({ userId: uid }).select("score createdAt").lean(),
    ProfileModel.findOne({ userId: uid }).lean(),
    ApplicationModel.find({ userId: uid }).select("stage stageChangedAt createdAt").lean(),
    InterviewSessionModel.find({ userId: uid }).select("status readiness answers.answeredAt createdAt updatedAt").lean(),
    RoadmapModel.findOne({ userId: uid }).sort({ createdAt: -1 }).select("skills.name skills.status").lean(),
    findOwned("QuizAttempt", userId),
    findOwned("CodeSubmission", userId, 5000),
    loadCommunity(userId),
    findOwned("MentorBooking", userId),
    findOwned("VideoResume", userId),
    findOwned("Document", userId),
  ]);

  return {
    analyses: analyses.map((a) => ({ createdAt: a.createdAt, score: a.score })),
    profileCompleteness: profile ? computeCompleteness(profile as unknown as CompletenessInput).score : null,
    applications: applications.map((a) => ({ createdAt: a.createdAt, stage: a.stage, stageChangedAt: a.stageChangedAt ?? null })),
    interviews: interviews.map((s) => {
      const answered = s.answers.map((a) => a.answeredAt).filter((d): d is Date => d instanceof Date);
      const last = answered.length ? new Date(Math.max(...answered.map((d) => d.getTime()))) : s.updatedAt;
      return { completedAt: s.status === "completed" ? last : null, readiness: s.readiness ?? 0, lastActivityAt: last };
    }),
    roadmapSkills: (roadmap?.skills ?? []).map((s) => ({ name: s.name, status: s.status })),
    quizzes: mapOrNull(quizzes, adaptQuizAttempts),
    codeSubmissions: mapOrNull(code, adaptCodeSubmissions),
    community,
    mentorSessions: mapOrNull(mentors, adaptMentorBookings),
    videoResumes: mapOrNull(videos, adaptCreated),
    documents: mapOrNull(documents, adaptCreated),
  };
}
