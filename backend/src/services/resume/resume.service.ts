import { isValidObjectId, Types } from "mongoose";
import { AnalysisModel } from "../../models/Analysis.js";
import { JobListingModel } from "../../models/JobListing.js";
import { ResumeModel, toResumeDTO, type ResumeDoc } from "../../models/Resume.js";
import { UserModel } from "../../models/User.js";
import type { ResumeSection, ResumeUpdate } from "../../schemas/resume.schema.js";
import { AppError } from "../../utils/AppError.js";
import { runAtsChecks } from "../ats.js";
import { parseResumeToProfile } from "../ai.js";
import { extractResume } from "../extract.service.js";
import { getOrCreateProfile } from "../profile.service.js";
import { blankSections, sectionsFromImport, sectionsFromProfile } from "./build.js";
import { renderResumeText } from "./render.js";
import { DEFAULT_TEMPLATE, templateMeta, type TemplateId } from "./templates.js";

export const MAX_RESUMES_PER_USER = 50;
const MAX_ANALYSES_PER_RESUME = 50;

/** The user's own resume, or 404 (also for other users' ids, so ids can't be probed). */
export async function getOwnedResume(userId: string, id: string): Promise<ResumeDoc> {
  if (!isValidObjectId(id)) throw AppError.notFound("Resume not found.");
  const resume = await ResumeModel.findOne({ _id: id, userId });
  if (!resume) throw AppError.notFound("Resume not found.");
  return resume;
}

export function defaultTheme(templateId: TemplateId) {
  const t = templateMeta(templateId).theme;
  return { accent: t.accent, font: t.font, fontScale: 1, spacing: "normal" as const, pageMode: "one" as const, paperSize: "a4" as const };
}

async function assertQuota(userId: string) {
  if ((await ResumeModel.countDocuments({ userId })) >= MAX_RESUMES_PER_USER)
    throw AppError.conflict(`You can keep up to ${MAX_RESUMES_PER_USER} resumes. Delete one you no longer need first.`);
}

export type CreateInput = {
  mode: "blank" | "profile" | "upload";
  title?: string;
  targetRole?: string;
  templateId?: TemplateId;
  file?: { buffer: Buffer; originalname: string };
};

export async function createResume(userId: string, input: CreateInput): Promise<{ resume: ResumeDoc; meta?: { source: string; mockReason: string | null } }> {
  await assertQuota(userId);
  const templateId = input.templateId ?? DEFAULT_TEMPLATE;
  const tpl = templateMeta(templateId);
  const base = { userId: new Types.ObjectId(userId), templateId, theme: defaultTheme(templateId), targetRole: input.targetRole ?? "" };

  if (input.mode === "profile") {
    const profile = await getOrCreateProfile(userId);
    const sections = sectionsFromProfile(profile, templateId, input.targetRole);
    const headline = profile.professional.currentTitle || input.targetRole || profile.preferences.targetRoles[0] || "";
    const resume = await ResumeModel.create({
      ...base,
      title: input.title || (headline ? `${headline} resume` : `${profile.personal.fullName || "My"} resume`),
      targetRole: input.targetRole || profile.preferences.targetRoles[0] || "",
      photo: { show: tpl.supportsPhoto && !!profile.personal.photo, shape: "circle" },
      sections,
      createdFrom: "profile",
    });
    return { resume };
  }

  if (input.mode === "upload") {
    if (!input.file) throw AppError.badRequest("Please attach your resume (PDF or DOCX).");
    const { text } = await extractResume(input.file.buffer);
    const parsed = await parseResumeToProfile(text);
    const sections = sectionsFromImport(parsed.profile, text, templateId);
    const fileTitle = input.file.originalname.replace(/\.(pdf|docx)$/i, "").replace(/[<>]/g, "").trim().slice(0, 120);
    const resume = await ResumeModel.create({
      ...base,
      title: input.title || fileTitle || "Imported resume",
      photo: { show: false, shape: "circle" },
      sections,
      createdFrom: "upload",
    });
    return { resume, meta: { source: parsed.source, mockReason: parsed.source === "mock" ? parsed.mockReason : null } };
  }

  const user = await UserModel.findById(userId).select("name email").lean();
  const resume = await ResumeModel.create({
    ...base,
    title: input.title || "Untitled resume",
    photo: { show: false, shape: "circle" },
    sections: blankSections(templateId, { name: user?.name, email: user?.email }),
    createdFrom: "blank",
  });
  return { resume };
}

export async function updateResume(userId: string, id: string, update: ResumeUpdate): Promise<ResumeDoc> {
  const resume = await getOwnedResume(userId, id);
  if (update.title !== undefined) resume.title = update.title;
  if (update.targetRole !== undefined) resume.targetRole = update.targetRole;
  if (update.versionLabel !== undefined) resume.versionLabel = update.versionLabel || resume.versionLabel;
  if (update.templateId !== undefined) resume.templateId = update.templateId;
  for (const [k, v] of Object.entries(update.theme ?? {})) if (v !== undefined) resume.set(`theme.${k}`, v);
  for (const [k, v] of Object.entries(update.photo ?? {})) if (v !== undefined) resume.set(`photo.${k}`, v);
  if (update.sections !== undefined) {
    resume.set("sections", update.sections);
    resume.markModified("sections");
  }
  await resume.save();
  return resume;
}

/** A new version of the resume: same content, parentId → source, label v{n} within the lineage. */
export async function duplicateResume(userId: string, id: string): Promise<ResumeDoc> {
  const source = await getOwnedResume(userId, id);
  await assertQuota(userId);
  const rootId = source.rootId ?? source._id;
  const inLineage = await ResumeModel.countDocuments({ userId, $or: [{ _id: rootId }, { rootId }] });
  const o = source.toObject();
  return ResumeModel.create({
    userId: o.userId,
    title: `${o.title.replace(/ \(v\d+\)$/, "")} (v${inLineage + 1})`.slice(0, 120),
    targetRole: o.targetRole,
    templateId: o.templateId,
    theme: o.theme,
    photo: o.photo,
    sections: o.sections,
    parentId: source._id,
    rootId,
    versionLabel: `v${inLineage + 1}`,
    jobId: o.jobId,
    jobTitle: o.jobTitle,
    createdFrom: "copy",
  });
}

export const resumeText = (r: ResumeDoc) => renderResumeText({ sections: r.sections });

/** List with the live ATS score of each resume and the analyses run with it. */
export async function listResumes(userId: string) {
  const resumes = await ResumeModel.find({ userId }).sort({ updatedAt: -1 }).limit(MAX_RESUMES_PER_USER);
  const ids = resumes.flatMap((r) => r.analysisIds);
  const analyses = ids.length
    ? await AnalysisModel.find({ _id: { $in: ids }, userId }).select("jobTitle company score createdAt").lean()
    : [];
  const byId = new Map(analyses.map((a) => [String(a._id), a]));

  return resumes.map((r) => {
    const runs = r.analysisIds
      .map((aid) => byId.get(String(aid)))
      .filter((a): a is NonNullable<typeof a> => !!a)
      .map((a) => ({ id: String(a._id), jobTitle: a.jobTitle, company: a.company, score: a.score, createdAt: a.createdAt }))
      .reverse(); // newest first
    return { ...toResumeDTO(r), atsScore: runAtsChecks(resumeText(r)).summary.score, analyses: runs };
  });
}

export async function recordAnalysis(resume: ResumeDoc, analysisId: Types.ObjectId) {
  await ResumeModel.updateOne({ _id: resume._id }, { $push: { analysisIds: { $each: [analysisId], $slice: -MAX_ANALYSES_PER_RESUME } } });
}

/* ─── Tailor to a job ─────────────────────────────────────────────────────── */

const stripHtml = (s: string) =>
  s
    .replace(/<(br|\/p|\/li|\/h\d|\/div)\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();

/** A saved JobListing (404 if unknown) or the pasted description. */
export async function loadJobInput(input: { jobId?: string; jobDescription?: string; jobTitle?: string; company?: string }) {
  if (input.jobId) {
    const job = isValidObjectId(input.jobId) ? await JobListingModel.findById(input.jobId).lean() : null;
    if (!job) throw AppError.notFound("Job not found. It may have expired; paste the description instead.");
    return {
      jobId: String(job._id),
      title: input.jobTitle || job.title,
      company: input.company || job.company?.name || "",
      description: stripHtml(job.description ?? "").slice(0, 12_000),
      skills: (job.skills ?? []).slice(0, 60),
    };
  }
  return { jobId: null, title: input.jobTitle ?? "", company: input.company ?? "", description: (input.jobDescription ?? "").slice(0, 12_000), skills: [] as string[] };
}

export const tailoredLabel = (title: string, company: string) => {
  const label = `Tailored: ${title || "pasted job description"}${company ? ` @ ${company}` : ""}`;
  return label.length > 80 ? `${label.slice(0, 79)}…` : label;
};

/** A new version in the source's lineage with the tailored sections. */
export async function createTailoredVersion(source: ResumeDoc, sections: ResumeSection[], job: { jobId: string | null; title: string; company: string }) {
  await assertQuota(String(source.userId));
  const rootId = source.rootId ?? source._id;
  const o = source.toObject();
  const label = tailoredLabel(job.title, job.company);
  return ResumeModel.create({
    userId: o.userId,
    title: `${o.title.replace(/ \((v\d+|tailored[^)]*)\)$/i, "")} (${job.company || job.title || "tailored"})`.slice(0, 120),
    targetRole: job.title ? job.title.slice(0, 120) : o.targetRole,
    templateId: o.templateId,
    theme: o.theme,
    photo: o.photo,
    sections,
    parentId: source._id,
    rootId,
    versionLabel: label,
    jobId: job.jobId,
    jobTitle: job.title ? job.title.slice(0, 120) : null,
    createdFrom: "tailored",
  });
}
