import type { Request, Response } from "express";
import { toAnalysisDTO } from "../models/Analysis.js";
import { toResumeDTO } from "../models/Resume.js";
import { analyzeResumeSchema, resumeCreateSchema, resumeUpdateSchema, suggestSchema, tailorApplySchema, tailorSchema } from "../schemas/resume.schema.js";
import { createAnalysis } from "../services/analysis.service.js";
import { countWords, runAtsChecks } from "../services/ats.js";
import { keywordCoverage } from "../services/keywords.service.js";

const scoreText = (text: string, jd: string) => ({ ats: runAtsChecks(text).summary.score, keywordCoverage: keywordCoverage(text, jd).coverage });
import { getOrCreateProfile } from "../services/profile.service.js";
import { buildResumeDocx } from "../services/resume/docx.js";
import {
  createResume,
  createTailoredVersion,
  duplicateResume,
  loadJobInput,
  getOwnedResume,
  listResumes,
  recordAnalysis,
  resumeText,
  updateResume,
} from "../services/resume/resume.service.js";
import { profileText, suggestForResume } from "../services/resume/suggest.js";
import { applyTailorChanges, groundTailoredText, tailorResume } from "../services/resume/tailor.js";
import { AppError } from "../utils/AppError.js";

/** GET /api/resumes: the user's resumes, newest first, with live ATS score and analyses run. */
export async function list(req: Request, res: Response) {
  res.json({ resumes: await listResumes(req.userId!) });
}

/** POST /api/resumes: { mode: "blank" | "profile" } as JSON, or multipart with mode=upload and a "resume" file. */
export async function create(req: Request, res: Response) {
  const input = resumeCreateSchema.parse(req.body ?? {});
  const mode = req.file ? "upload" : input.mode;
  if (mode === "upload" && !req.file) throw AppError.badRequest("Please attach your resume (PDF or DOCX).");
  const { resume, meta } = await createResume(req.userId!, { ...input, mode, file: req.file });
  res.status(201).json({ resume: toResumeDTO(resume), ...(meta ? { import: meta } : {}) });
}

export async function getOne(req: Request, res: Response) {
  res.json({ resume: toResumeDTO(await getOwnedResume(req.userId!, String(req.params.id))) });
}

export async function patch(req: Request, res: Response) {
  const update = resumeUpdateSchema.parse(req.body ?? {});
  res.json({ resume: toResumeDTO(await updateResume(req.userId!, String(req.params.id), update)) });
}

export async function remove(req: Request, res: Response) {
  const resume = await getOwnedResume(req.userId!, String(req.params.id));
  await resume.deleteOne();
  res.status(204).end();
}

export async function duplicate(req: Request, res: Response) {
  res.status(201).json({ resume: toResumeDTO(await duplicateResume(req.userId!, String(req.params.id))) });
}

/** GET /api/resumes/:id/text: the plain-text rendering an ATS would read. */
export async function text(req: Request, res: Response) {
  const resume = await getOwnedResume(req.userId!, String(req.params.id));
  res.type("text/plain; charset=utf-8").send(resumeText(resume));
}

export async function ats(req: Request, res: Response) {
  const resume = await getOwnedResume(req.userId!, String(req.params.id));
  const body = resumeText(resume);
  res.json({ report: runAtsChecks(body), words: countWords(body) });
}

/** POST /api/resumes/:id/analyze: a normal analysis (shows in history) with this resume's text. */
export async function analyze(req: Request, res: Response) {
  const { jobDescription, jobTitle } = analyzeResumeSchema.parse(req.body ?? {});
  const resume = await getOwnedResume(req.userId!, String(req.params.id));
  const body = resumeText(resume);
  if (countWords(body) < 30) throw AppError.badRequest("Add more to your resume first: it needs at least a few sections filled in to be analysed.");
  const analysis = await createAnalysis({ userId: req.userId!, resumeText: body, resumeFileName: resume.title.slice(0, 120), jobDescription, jobTitle });
  await recordAnalysis(resume, analysis._id);
  res.status(201).json({ analysis: toAnalysisDTO(analysis) });
}

const safeFileName = (s: string) => s.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").slice(0, 80) || "resume";

export async function docx(req: Request, res: Response) {
  const resume = await getOwnedResume(req.userId!, String(req.params.id));
  const profile = await getOrCreateProfile(req.userId!);
  const buf = await buildResumeDocx(resume.toObject(), profile.personal.photo);
  const name = safeFileName(resume.title);
  res
    .status(200)
    .set({
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${name}.docx"; filename*=UTF-8''${encodeURIComponent(name)}.docx`,
      "Cache-Control": "no-store",
    })
    .send(buf);
}

/** POST /api/resumes/:id/ai/suggest: suggestions to accept/edit/dismiss. Nothing is saved. */
export async function suggest(req: Request, res: Response) {
  const input = suggestSchema.parse(req.body ?? {});
  const resume = await getOwnedResume(req.userId!, String(req.params.id));
  const profile = await getOrCreateProfile(req.userId!);
  const result = await suggestForResume({ title: resume.title, targetRole: resume.targetRole, sections: resume.sections }, profile, input);
  res.json(result);
}

async function tailorContext(req: Request, input: { jobId?: string; jobDescription?: string; jobTitle?: string; company?: string }) {
  const resume = await getOwnedResume(req.userId!, String(req.params.id));
  const job = await loadJobInput(input);
  if (job.description.length < 80 && job.skills.length === 0)
    throw AppError.badRequest("This job has no description to tailor against. Paste the full job description instead.");
  if (countWords(resumeText(resume)) < 30) throw AppError.badRequest("Add more to your resume first: it needs at least a few sections filled in to be tailored.");
  const profile = await getOrCreateProfile(req.userId!);
  const preview = await tailorResume(
    { title: resume.title, targetRole: resume.targetRole, templateId: resume.templateId, theme: resume.theme, photo: resume.photo, sections: resume.sections },
    profile,
    job,
  );
  return { resume, job, profile, preview };
}

/**
 * POST /api/resumes/:id/tailor: a preview of this resume tailored to a job. Nothing is saved.
 * Skills the user doesn't have (resume or profile) are only listed as gaps, never added.
 */
export async function tailor(req: Request, res: Response) {
  const input = tailorSchema.parse(req.body ?? {});
  const { resume, job, preview } = await tailorContext(req, input);
  const { jdText: _jd, ...rest } = preview;
  res.json({ resumeId: String(resume._id), jobId: job.jobId, ...rest });
}

/**
 * POST /api/resumes/:id/tailor/apply: a NEW version (lineage kept) with only the accepted changes,
 * then an analysis of the original and of the new version against the job.
 */
export async function tailorApply(req: Request, res: Response) {
  const input = tailorApplySchema.parse(req.body ?? {});
  const { resume, job, profile, preview } = await tailorContext(req, input);
  const known = new Set(preview.changes.map((c) => c.id));
  const accepted = new Set(input.acceptedChangeIds.filter((id) => known.has(id)));
  if (accepted.size === 0) throw AppError.badRequest("Accept at least one change to create a tailored version.");

  // Edited text is grounded like the AI's: truly-missing skills are removed.
  const source = `${resumeText(resume)}\n${profileText(profile)}`;
  const missing = preview.skills.missing.map((t) => t.term);
  const texts: Record<string, string> = {};
  for (const c of preview.changes) {
    const edit = input.edits[c.id];
    if (!accepted.has(c.id) || c.kind === "skills" || edit == null || !edit.trim()) continue;
    texts[c.id] = groundTailoredText(edit, source, missing).text;
  }
  const sections = applyTailorChanges(resume.sections, preview.changes, accepted, texts);
  const version = await createTailoredVersion(resume, sections, job);

  const jobTitle = [job.title, job.company].filter(Boolean).join(" @ ").slice(0, 120);
  const [before, after] = await Promise.all([
    createAnalysis({ userId: req.userId!, resumeText: resumeText(resume), resumeFileName: resume.title.slice(0, 120), jobDescription: preview.jdText, jobTitle }),
    createAnalysis({ userId: req.userId!, resumeText: resumeText(version), resumeFileName: version.title.slice(0, 120), jobDescription: preview.jdText, jobTitle }),
  ]);
  await recordAnalysis(resume, before._id);
  await recordAnalysis(version, after._id);
  const fresh = (await getOwnedResume(req.userId!, String(version._id))) ?? version;
  res.status(201).json({
    resume: toResumeDTO(fresh),
    appliedChangeIds: [...accepted],
    before: { analysisId: String(before._id), score: before.score },
    after: { analysisId: String(after._id), score: after.score },
    scores: { before: preview.scores.before, after: scoreText(resumeText(version), preview.jdText) },
  });
}
