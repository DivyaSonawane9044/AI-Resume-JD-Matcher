/** Loads the owned records a draft or an outreach may reference. Every lookup is scoped to the user. */
import { isValidObjectId } from "mongoose";
import { ApplicationModel } from "../../models/career/Application.js";
import { ContactModel } from "../../models/Contact.js";
import { JobListingModel } from "../../models/JobListing.js";
import { ProfileModel } from "../../models/Profile.js";
import { UserModel } from "../../models/User.js";
import { AppError } from "../../utils/AppError.js";
import type { DraftContext } from "./draft.js";

export async function findOwnedContact(userId: string, id: string) {
  if (!isValidObjectId(id)) throw AppError.notFound("Contact not found.");
  const contact = await ContactModel.findOne({ _id: id, userId });
  if (!contact) throw AppError.notFound("Contact not found.");
  return contact;
}

/** An application from the tracker; 404 (not 403) when it's someone else's, so ids don't leak. */
export async function findOwnedApplication(userId: string, id: string) {
  if (!isValidObjectId(id)) throw AppError.notFound("Application not found.");
  const app = await ApplicationModel.findOne({ _id: id, userId });
  if (!app) throw AppError.notFound("Application not found.");
  return app;
}

/** Job listings are public records; the id only has to exist. */
export async function findJob(id: string) {
  if (!isValidObjectId(id)) throw AppError.notFound("Job not found.");
  const job = await JobListingModel.findById(id, { title: 1, company: 1 }).lean();
  if (!job) throw AppError.notFound("Job not found.");
  return job;
}

const LEVEL_RANK: Record<string, number> = { expert: 0, advanced: 1, intermediate: 2, beginner: 3 };

export async function buildDraftContext(
  userId: string,
  { contactId, applicationId, jobId, extra }: { contactId?: string; applicationId?: string; jobId?: string; extra?: string },
): Promise<DraftContext> {
  const [user, profile, contact, application, job] = await Promise.all([
    UserModel.findById(userId, { name: 1 }).lean(),
    ProfileModel.findOne({ userId }).lean(),
    contactId ? findOwnedContact(userId, contactId) : null,
    applicationId ? findOwnedApplication(userId, applicationId) : null,
    jobId ? findJob(jobId) : null,
  ]);

  const skills = [...(profile?.skills ?? [])]
    .filter((s) => s.name?.trim())
    .map((s, i) => ({ name: s.name.trim(), rank: LEVEL_RANK[s.level ?? ""] ?? 4, i }))
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .slice(0, 5)
    .map((s) => s.name);

  const roles = [...(profile?.experience ?? [])].filter((e) => e.title || e.company);
  roles.sort((a, b) => Number(b.current) - Number(a.current) || (b.startDate ?? "").localeCompare(a.startDate ?? ""));
  const recent = roles[0];

  return {
    sender: {
      name: profile?.personal?.fullName?.trim() || user?.name || "",
      title: profile?.professional?.currentTitle?.trim() ?? "",
      years: profile?.professional?.totalExperienceYears ?? null,
      skills,
      recentRole: recent ? { title: recent.title, company: recent.company } : null,
      targetRole: profile?.preferences?.targetRoles?.find((r) => r.trim())?.trim() ?? "",
    },
    contact: contact
      ? { name: contact.name, role: contact.role, company: contact.company, specialisation: contact.specialisation, source: contact.source }
      : null,
    job: job
      ? { title: job.title, company: job.company?.name ?? "" }
      : application
        ? { title: application.title, company: application.company }
        : null,
    application: application ? { stage: application.stage, applied: application.stage !== "saved" || application.appliedAt != null } : null,
    extra: extra?.trim() ?? "",
  };
}
