import type { Request, Response } from "express";
import { isValidObjectId } from "mongoose";
import { AnalysisModel } from "../../models/Analysis.js";
import type { CoverLetterRequest } from "../../schemas/career/coverLetter.schema.js";
import type { LinkedinRequest } from "../../schemas/career/linkedin.schema.js";
import type { OfferInput } from "../../schemas/career/offers.schema.js";
import { generateCoverLetter } from "../../services/career/coverLetter.js";
import { optimiseLinkedin } from "../../services/career/linkedin.js";
import { compareOffers as runCompareOffers } from "../../services/career/offers.js";
import { AppError } from "../../utils/AppError.js";

/** Resume + JD from the user's own analysis (if given), overridden by anything pasted. */
async function resolveInputs(userId: string, body: CoverLetterRequest) {
  let resume = body.resumeText ?? "";
  let jd = body.jobDescription ?? "";
  let role = body.role;
  let company = body.company;
  if (body.analysisId) {
    if (!isValidObjectId(body.analysisId)) throw AppError.notFound("Analysis not found.");
    const analysis = await AnalysisModel.findOne({ _id: body.analysisId, userId }).select("resumeText jobDescription jobTitle company").lean();
    if (!analysis) throw AppError.notFound("Analysis not found.");
    resume ||= analysis.resumeText;
    jd ||= analysis.jobDescription;
    role ||= analysis.jobTitle === "Untitled role" ? "" : analysis.jobTitle;
    company ||= analysis.company ?? "";
  }
  if (!jd) {
    throw AppError.badRequest("Paste the job description, or pick an analysis that has one.", [
      { path: "jobDescription", message: "Paste the job description (at least 80 characters)." },
    ]);
  }
  return { resume, jd, role, company };
}

export async function coverLetter(req: Request, res: Response) {
  const body = req.body as CoverLetterRequest; // validated by validateBody in the route
  const inputs = await resolveInputs(req.userId!, body);
  const { result, meta } = await generateCoverLetter({ ...inputs, tone: body.tone, length: body.length });
  res.json({ result, ...meta });
}

export async function linkedin(req: Request, res: Response) {
  const body = req.body as LinkedinRequest;
  const { result, meta } = await optimiseLinkedin(body);
  res.json({ result, ...meta });
}

export async function compareOffers(req: Request, res: Response) {
  const { offers } = req.body as { offers: OfferInput[] };
  const { result, meta } = await runCompareOffers(offers);
  res.json({ result, ...meta });
}
