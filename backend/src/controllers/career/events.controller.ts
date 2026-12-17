import type { Request, Response } from "express";
import { isValidObjectId, Types } from "mongoose";
import { CareerEventModel, type CareerEventDoc } from "../../models/career/CareerEvent.js";
import { ApplicationModel } from "../../models/career/Application.js";
import { RoadmapModel } from "../../models/career/Roadmap.js";
import { eventsQuerySchema, type CreateEventInput, type UpdateEventInput } from "../../schemas/career/events.schema.js";
import { EVENT_PLATFORMS } from "../../data/career/eventPlatforms.js";
import { applicationEvents, mergeEvents, ownEvent, roadmapEvents, toIcs, type CalendarEvent } from "../../services/career/events.js";
import { DAY_MS } from "../../services/career/applicationStats.js";
import { AppError } from "../../utils/AppError.js";

const toDTO = (e: CareerEventDoc) => ownEvent(e);

/** Own events overlapping [from, to] plus read-only events derived from the tracker and roadmap. */
async function loadCalendar(userId: string, from: Date, to: Date): Promise<CalendarEvent[]> {
  const uid = new Types.ObjectId(userId);
  const [own, apps, roadmap] = await Promise.all([
    // An own event overlaps if it starts before `to` and ends (or starts) after `from`.
    CareerEventModel.find({
      userId: uid,
      startsAt: { $lte: to },
      $or: [{ endsAt: { $gte: from } }, { startsAt: { $gte: from } }],
    })
      .sort({ startsAt: 1 })
      .limit(1000)
      .lean(),
    ApplicationModel.find({
      userId: uid,
      archived: false,
      $or: [{ reminderAt: { $gte: from, $lte: to } }, { stage: "interview", stageChangedAt: { $gte: from, $lte: to } }],
    })
      .select("title company stage stageChangedAt reminderAt jobUrl archived")
      .limit(500)
      .lean(),
    RoadmapModel.findOne({ userId: uid }).sort({ createdAt: -1 }).select("targetRole createdAt skills").lean(),
  ]);
  return mergeEvents(
    [
      own.map(ownEvent),
      applicationEvents(
        apps.map((a) => ({
          id: String(a._id),
          title: a.title,
          company: a.company,
          stage: a.stage,
          stageChangedAt: a.stageChangedAt ?? null,
          reminderAt: a.reminderAt ?? null,
          jobUrl: a.jobUrl,
          archived: a.archived,
        })),
      ),
      roadmapEvents(
        roadmap
          ? {
              id: String(roadmap._id),
              targetRole: roadmap.targetRole,
              createdAt: roadmap.createdAt,
              skills: roadmap.skills.map((s) => ({
                name: s.name,
                status: s.status,
                weekPlan: s.weekPlan.map((w) => ({ week: w.week, focus: w.focus, tasks: [...w.tasks] })),
              })),
            }
          : null,
      ),
    ],
    from,
    to,
  );
}

/** GET /api/events?from&to (defaults: 31 days back to 120 days ahead). */
export async function list(req: Request, res: Response) {
  const q = eventsQuerySchema.parse(req.query);
  const now = Date.now();
  const from = q.from ?? new Date(now - 31 * DAY_MS);
  const to = q.to ?? new Date(Math.max(from.getTime(), now) + 120 * DAY_MS);
  res.json({ events: await loadCalendar(req.userId!, from, to), from, to });
}

/** GET /api/events/ics: upcoming events (today onwards, one year) as an .ics file. */
export async function ics(req: Request, res: Response) {
  const now = new Date();
  const from = new Date(now.getTime() - DAY_MS);
  const events = await loadCalendar(req.userId!, from, new Date(now.getTime() + 365 * DAY_MS));
  res.setHeader("Content-Type", "text/calendar; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="career-calendar.ics"');
  res.setHeader("Cache-Control", "no-store");
  res.send(toIcs(events, now));
}

/** GET /api/events/discover: platforms to find events on (links only). */
export function discover(_req: Request, res: Response) {
  res.json({ platforms: EVENT_PLATFORMS });
}

export async function create(req: Request, res: Response) {
  const input = req.body as CreateEventInput;
  const event = await CareerEventModel.create({ ...input, userId: req.userId });
  res.status(201).json({ event: toDTO(event) });
}

async function findOwned(req: Request) {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw AppError.notFound("Event not found.");
  const event = await CareerEventModel.findOne({ _id: id, userId: req.userId });
  if (!event) throw AppError.notFound("Event not found.");
  return event;
}

export async function update(req: Request, res: Response) {
  const event = await findOwned(req);
  event.set(req.body as UpdateEventInput);
  if (event.endsAt && event.endsAt.getTime() < event.startsAt.getTime()) {
    throw AppError.badRequest("The end can't be before the start.");
  }
  await event.save();
  res.json({ event: toDTO(event) });
}

export async function remove(req: Request, res: Response) {
  const event = await findOwned(req);
  await event.deleteOne();
  res.status(204).end();
}
