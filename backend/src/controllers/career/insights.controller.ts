import type { Request, Response } from "express";
import type { QueryFilter } from "mongoose";
import { buildJobFilter } from "../jobs.controller.js";
import { JobListingModel, type JobListing } from "../../models/JobListing.js";
import { jobFiltersSchema } from "../../schemas/jobs.schema.js";
import { companiesQuerySchema, salaryQuerySchema } from "../../schemas/career/insights.schema.js";
import { aggregateSalaries, type SalaryListing } from "../../services/career/salaryAggregation.js";
import { buildMatchTerms, COMPANY_BOARD_SOURCES, groupByCompany, type BoardListing } from "../../services/career/companyBoards.js";
import { getMatchProfileWithSource } from "../../services/jobs/matchProfile.js";

/** Upper bound on listings read per request (aggregation happens in the app). */
const MAX_LISTINGS = 5000;
const MAX_COMPANIES = 60;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Every word of the role must appear in the title ("frontend developer" matches "Senior Frontend Developer"). */
export function titleFilter(q: string | undefined): Record<string, unknown>[] {
  const words = (q ?? "").split(/\s+/).filter(Boolean).slice(0, 8);
  return words.map((w) => ({ title: new RegExp(escapeRe(w), "i") }));
}

/** GET /api/insights/salary?q=&city=&country=&experience= */
export async function salary(req: Request, res: Response) {
  const query = salaryQuerySchema.parse(req.query);
  // Same visibility, location and experience rules as the jobs search.
  const base = buildJobFilter(jobFiltersSchema.parse({ city: query.city, country: query.country, experience: query.experience }));
  const matching = { $and: [base, ...titleFilter(query.q)] } as QueryFilter<JobListing>;
  const disclosed = { $and: [base, ...titleFilter(query.q), { "salary.disclosed": true }] } as QueryFilter<JobListing>;

  const [matchedListings, rows] = await Promise.all([
    JobListingModel.countDocuments(matching),
    JobListingModel.find(disclosed)
      .sort({ postedAt: -1 })
      .limit(MAX_LISTINGS)
      .select("title company.name salary experienceMin")
      .lean(),
  ]);

  const listings: SalaryListing[] = rows.map((r) => ({
    title: r.title,
    company: r.company?.name ?? "",
    currency: r.salary?.currency ?? null,
    salaryMin: r.salary?.min ?? null,
    salaryMax: r.salary?.max ?? null,
    salaryPeriod: (r.salary?.period ?? null) as SalaryListing["salaryPeriod"],
    experienceMin: r.experienceMin ?? null,
  }));

  res.json({ query, matchedListings, disclosedListings: listings.length, ...aggregateSalaries(listings) });
}

/** GET /api/insights/companies?q= */
export async function companies(req: Request, res: Response) {
  const { q } = companiesQuerySchema.parse(req.query);
  const [{ profile }, rows] = await Promise.all([
    getMatchProfileWithSource(req.userId!),
    JobListingModel.find({ status: { $in: ["active", "stale"] }, duplicateOf: null, source: { $in: [...COMPANY_BOARD_SOURCES] } } as QueryFilter<JobListing>)
      .sort({ postedAt: -1 })
      .limit(MAX_LISTINGS)
      .select("source feed title skills location company originalUrl applyUrl postedAt")
      .lean(),
  ]);

  const terms = buildMatchTerms(q, profile);
  const listings: BoardListing[] = rows.map((r) => ({
    id: String(r._id),
    source: r.source,
    feed: r.feed,
    title: r.title,
    skills: r.skills ?? [],
    location: r.location ?? "",
    company: { name: r.company?.name ?? "", domain: r.company?.domain ?? null, logoUrl: r.company?.logoUrl ?? null },
    originalUrl: r.originalUrl,
    applyUrl: r.applyUrl,
    postedAt: r.postedAt ?? null,
  }));
  const groups = groupByCompany(listings, terms);

  res.json({
    basis: terms.basis,
    terms: { titlePhrases: terms.titlePhrases.slice(0, 10), skills: terms.skills.slice(0, 15) },
    totalCompanies: groups.length,
    totalOpenings: listings.length,
    companies: groups.slice(0, MAX_COMPANIES),
  });
}
