import type { Request, Response } from "express";
import { isValidObjectId, Types } from "mongoose";
import { ApplicationModel, toApplicationDTO, type ApplicationStage } from "../../models/career/Application.js";
import { AnalysisModel } from "../../models/Analysis.js";
import {
  applicationQuerySchema,
  type CreateApplicationInput,
  type UpdateApplicationInput,
} from "../../schemas/career/application.schema.js";
import { applyStageDates, computeApplicationStats, computeWeeklyReport, DAY_MS, type StatsApplication } from "../../services/career/applicationStats.js";
import { AppError } from "../../utils/AppError.js";

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function list(req: Request, res: Response) {
  const { stage, q, includeArchived } = applicationQuerySchema.parse(req.query);
  const filter: Record<string, unknown> = { userId: req.userId };
  if (!includeArchived) filter.archived = false;
  if (stage) filter.stage = stage;
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ title: rx }, { company: rx }];
  }
  const items = await ApplicationModel.find(filter).sort({ updatedAt: -1 }).limit(500);
  res.json({ applications: items.map(toApplicationDTO) });
}

/** POST /. With a jobId that this user already saved, returns the existing one (200): "Save job" is idempotent. */
export async function create(req: Request, res: Response) {
  const input = req.body as CreateApplicationInput;

  if (input.jobId) {
    const existing = await ApplicationModel.findOne({ userId: req.userId, jobId: input.jobId });
    if (existing) {
      res.status(200).json({ application: toApplicationDTO(existing) });
      return;
    }
  }

  const now = new Date();
  const stage: ApplicationStage = input.stage ?? "saved";
  const dates = applyStageDates({ appliedAt: input.appliedAt ?? null, repliedAt: null as Date | null }, stage, now);

  try {
    const app = await ApplicationModel.create({ ...input, ...dates, stage, stageChangedAt: now, userId: req.userId });
    res.status(201).json({ application: toApplicationDTO(app) });
  } catch (err) {
    // Two "Save job" clicks racing each other: the unique index wins, return the one that was saved.
    if ((err as { code?: number })?.code === 11000 && input.jobId) {
      const existing = await ApplicationModel.findOne({ userId: req.userId, jobId: input.jobId });
      if (existing) {
        res.status(200).json({ application: toApplicationDTO(existing) });
        return;
      }
    }
    throw err;
  }
}

async function findOwned(req: Request) {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw AppError.notFound("Application not found.");
  const app = await ApplicationModel.findOne({ _id: id, userId: req.userId });
  if (!app) throw AppError.notFound("Application not found.");
  return app;
}

export async function update(req: Request, res: Response) {
  const app = await findOwned(req);
  const { salary, stage, ...rest } = req.body as UpdateApplicationInput;

  app.set(rest);
  if (salary) {
    app.set("salary", {
      min: salary.min !== undefined ? salary.min : (app.salary?.min ?? null),
      max: salary.max !== undefined ? salary.max : (app.salary?.max ?? null),
      currency: salary.currency ?? app.salary?.currency ?? "INR",
    });
  }
  if (stage && stage !== app.stage) {
    const now = new Date();
    app.stage = stage;
    app.stageChangedAt = now;
    const dates = applyStageDates({ appliedAt: app.appliedAt ?? null, repliedAt: app.repliedAt ?? null }, stage, now);
    app.appliedAt = dates.appliedAt;
    app.repliedAt = dates.repliedAt;
  }
  if (app.salary?.min != null && app.salary?.max != null && app.salary.min > app.salary.max) {
    throw AppError.badRequest("Minimum salary must be below the maximum.");
  }

  await app.save();
  res.json({ application: toApplicationDTO(app) });
}

export async function remove(req: Request, res: Response) {
  const app = await findOwned(req);
  await app.deleteOne();
  res.status(204).end();
}

const STATS_FIELDS = "title company stage platform appliedAt repliedAt reminderAt stageChangedAt createdAt archived";

async function loadForStats(userId: string): Promise<StatsApplication[]> {
  const docs = await ApplicationModel.find({ userId }).select(STATS_FIELDS).lean();
  return docs.map((d) => ({
    id: String(d._id),
    title: d.title,
    company: d.company,
    stage: d.stage as ApplicationStage,
    platform: d.platform,
    appliedAt: d.appliedAt ?? null,
    repliedAt: d.repliedAt ?? null,
    reminderAt: d.reminderAt ?? null,
    stageChangedAt: d.stageChangedAt ?? null,
    createdAt: d.createdAt,
    archived: d.archived,
  }));
}

export async function stats(req: Request, res: Response) {
  res.json(computeApplicationStats(await loadForStats(req.userId!), new Date()));
}

export async function weeklyReport(req: Request, res: Response) {
  const now = new Date();
  const [apps, analyses] = await Promise.all([
    loadForStats(req.userId!),
    AnalysisModel.find({ userId: new Types.ObjectId(req.userId), createdAt: { $gte: new Date(now.getTime() - 14 * DAY_MS) } })
      .select("score createdAt")
      .lean(),
  ]);
  res.json({ report: computeWeeklyReport(apps, analyses.map((a) => ({ score: a.score, createdAt: a.createdAt })), now) });
}
