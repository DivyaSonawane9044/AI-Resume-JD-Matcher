import type { Request, Response } from "express";
import { isValidObjectId } from "mongoose";
import { AnalysisModel } from "../../models/Analysis.js";
import { JobListingModel } from "../../models/JobListing.js";
import { ApplicationModel, toApplicationDTO, type ApplicationDTO } from "../../models/career/Application.js";
import type { KitRequest } from "../../schemas/career/kit.schema.js";
import { buildKit, type KitJob } from "../../services/career/kit.service.js";
import { SOURCE_INFO, type SourceId } from "../../services/jobs/types.js";
import { AppError } from "../../utils/AppError.js";

type ListingLean = {
  _id: unknown;
  source: string;
  title: string;
  description?: string;
  location?: string;
  originalUrl: string;
  postedAt?: Date | null;
  company?: { name?: string };
  salary?: { min?: number | null; max?: number | null; currency?: string | null; period?: string | null; disclosed?: boolean };
};

/** POST /api/career/kit */
export async function createKit(req: Request, res: Response) {
  const body = req.body as KitRequest; // validated by validateBody in the route
  const userId = req.userId!;

  let resume = body.resumeText ?? "";
  let analysisJd = "";
  let analysisRole = "";
  let analysisCompany = "";
  if (body.analysisId) {
    if (!isValidObjectId(body.analysisId)) throw AppError.notFound("Analysis not found.");
    const analysis = await AnalysisModel.findOne({ _id: body.analysisId, userId }).select("resumeText jobDescription jobTitle company").lean();
    if (!analysis) throw AppError.notFound("Analysis not found.");
    resume ||= analysis.resumeText;
    analysisJd = analysis.jobDescription ?? "";
    analysisRole = analysis.jobTitle === "Untitled role" ? "" : (analysis.jobTitle ?? "");
    analysisCompany = analysis.company ?? "";
  }

  let listing: ListingLean | null = null;
  let job: KitJob;
  if (body.jobId) {
    listing = await JobListingModel.findById(body.jobId).lean<ListingLean>();
    if (!listing) throw AppError.notFound("Job not found. It may have been removed from the source.");
    const disclosed = listing.salary?.disclosed;
    job = {
      title: listing.title,
      company: listing.company?.name ?? "",
      description: body.jobDescription || listing.description || "",
      listing: {
        title: listing.title,
        company: listing.company?.name ?? "",
        description: listing.description ?? "",
        postedAt: listing.postedAt ?? null,
        salaryMin: disclosed ? (listing.salary?.min ?? null) : null,
        salaryMax: disclosed ? (listing.salary?.max ?? null) : null,
        salaryPeriod: (listing.salary?.period ?? null) as "year" | null,
        source: listing.source,
      },
    };
  } else {
    job = {
      title: body.role || analysisRole,
      company: body.company || analysisCompany,
      description: body.jobDescription || analysisJd,
      listing: null,
    };
  }

  if (job.description.trim().length < 80) {
    throw AppError.badRequest("Pick a job or paste the job description.", [
      { path: "jobDescription", message: body.jobId ? "This listing has no description. Paste the job description." : "Paste the job description (at least 80 characters)." },
    ]);
  }

  const kit = await buildKit({ resume, job });

  let tracker: { application: ApplicationDTO; created: boolean } | null = null;
  if (body.saveToTracker && listing) {
    const jobId = String(listing._id);
    const existing = await ApplicationModel.findOne({ userId, jobId });
    if (existing) {
      tracker = { application: toApplicationDTO(existing), created: false };
    } else {
      try {
        const created = await ApplicationModel.create({
          userId,
          jobId,
          title: listing.title.slice(0, 160),
          company: (listing.company?.name ?? "Unknown company").slice(0, 120),
          location: (listing.location ?? "").slice(0, 120),
          jobUrl: listing.originalUrl,
          source: listing.source,
          platform: SOURCE_INFO[listing.source as SourceId]?.name ?? listing.source,
          ...(body.analysisId ? { analysisId: body.analysisId } : {}),
        });
        tracker = { application: toApplicationDTO(created), created: true };
      } catch (err) {
        // Saved at the same moment by another request: the unique (userId, jobId) index wins.
        if ((err as { code?: number }).code !== 11000) throw err;
        const again = await ApplicationModel.findOne({ userId, jobId });
        if (again) tracker = { application: toApplicationDTO(again), created: false };
      }
    }
  }

  res.json({ ...kit, jobId: listing ? String(listing._id) : null, tracker });
}
