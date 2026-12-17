import type { Request, Response } from "express";
import { isValidObjectId } from "mongoose";
import { ContactModel, toContactDTO } from "../models/Contact.js";
import { OutreachModel, toOutreachDTO, type OutreachKind, type OutreachStatus } from "../models/Outreach.js";
import {
  contactQuerySchema,
  outreachQuerySchema,
  remindersQuerySchema,
  type CreateContactInput,
  type CreateOutreachInput,
  type DraftRequest,
  type OutreachStatusInput,
  type UpdateContactInput,
  type UpdateOutreachInput,
} from "../schemas/network.schema.js";
import { buildDraftContext, findJob, findOwnedApplication, findOwnedContact } from "../services/network/context.js";
import { defaultChannel, generateDraft } from "../services/network/draft.js";
import { OPEN_STATUSES, applyStatusChange, computeNetworkStats, dayBounds, reminderState, DAY_MS, type StatsOutreach } from "../services/network/tracking.js";
import { AppError } from "../utils/AppError.js";

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const userId = (req: Request) => req.userId!;

/* ─── Contacts ─────────────────────────────────────────────────────────────────── */

export async function listContacts(req: Request, res: Response) {
  const { q, tag } = contactQuerySchema.parse(req.query);
  const filter: Record<string, unknown> = { userId: userId(req) };
  if (tag) filter.tags = tag;
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ name: rx }, { company: rx }, { role: rx }, { specialisation: rx }];
  }
  const contacts = await ContactModel.find(filter).sort({ updatedAt: -1 }).limit(1000);
  res.json({ contacts: contacts.map(toContactDTO) });
}

export async function getContact(req: Request, res: Response) {
  const contact = await findOwnedContact(userId(req), String(req.params.id));
  const outreach = await OutreachModel.find({ userId: userId(req), contactId: contact._id }).sort({ createdAt: -1 });
  res.json({ contact: toContactDTO(contact), outreach: outreach.map(toOutreachDTO) });
}

export async function createContact(req: Request, res: Response) {
  const input = req.body as CreateContactInput;
  const contact = await ContactModel.create({ ...input, verifiedAt: input.verified ? new Date() : null, userId: userId(req) });
  res.status(201).json({ contact: toContactDTO(contact) });
}

export async function updateContact(req: Request, res: Response) {
  const contact = await findOwnedContact(userId(req), String(req.params.id));
  const input = req.body as UpdateContactInput;
  if (input.verified !== undefined && input.verified !== contact.verified) contact.verifiedAt = input.verified ? new Date() : null;
  contact.set(input);
  await contact.save();
  res.json({ contact: toContactDTO(contact) });
}

/** Deletes the contact and every outreach to them. */
export async function deleteContact(req: Request, res: Response) {
  const contact = await findOwnedContact(userId(req), String(req.params.id));
  await OutreachModel.deleteMany({ userId: userId(req), contactId: contact._id });
  await contact.deleteOne();
  res.status(204).end();
}

/* ─── Outreach ─────────────────────────────────────────────────────────────────── */

async function findOwnedOutreach(req: Request) {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw AppError.notFound("Message not found.");
  const o = await OutreachModel.findOne({ _id: id, userId: userId(req) });
  if (!o) throw AppError.notFound("Message not found.");
  return o;
}

/** Ownership checks for the records an outreach links to. */
async function checkLinks(uid: string, links: { applicationId?: string | null; jobId?: string | null }) {
  if (links.applicationId) await findOwnedApplication(uid, links.applicationId);
  if (links.jobId) await findJob(links.jobId);
}

export async function listOutreach(req: Request, res: Response) {
  const { contactId, status, applicationId } = outreachQuerySchema.parse(req.query);
  const filter: Record<string, unknown> = { userId: userId(req) };
  if (contactId) filter.contactId = contactId;
  if (status) filter.status = status;
  if (applicationId) filter.applicationId = applicationId;
  const outreach = await OutreachModel.find(filter).sort({ updatedAt: -1 }).limit(1000);
  res.json({ outreach: outreach.map(toOutreachDTO) });
}

export async function getOutreach(req: Request, res: Response) {
  res.json({ outreach: toOutreachDTO(await findOwnedOutreach(req)) });
}

export async function createOutreach(req: Request, res: Response) {
  const input = req.body as CreateOutreachInput;
  const uid = userId(req);
  await findOwnedContact(uid, input.contactId);
  await checkLinks(uid, input);
  const now = new Date();
  const o = await OutreachModel.create({
    ...input,
    channel: input.channel ?? defaultChannel(input.kind),
    userId: uid,
    status: "draft",
    history: [{ status: "draft", at: now, note: "" }],
  });
  res.status(201).json({ outreach: toOutreachDTO(o) });
}

export async function updateOutreach(req: Request, res: Response) {
  const o = await findOwnedOutreach(req);
  const input = req.body as UpdateOutreachInput;
  await checkLinks(userId(req), input);
  o.set(input);
  await o.save();
  res.json({ outreach: toOutreachDTO(o) });
}

export async function deleteOutreach(req: Request, res: Response) {
  const o = await findOwnedOutreach(req);
  await o.deleteOne();
  res.status(204).end();
}

/** POST /outreach/:id/status. Records every change in `history`; marking "sent" suggests a follow-up date. */
export async function setOutreachStatus(req: Request, res: Response) {
  const o = await findOwnedOutreach(req);
  const input = req.body as OutreachStatusInput;
  const state = {
    kind: o.kind as OutreachKind,
    status: o.status as OutreachStatus,
    sentAt: o.sentAt ?? null,
    followUpAt: o.followUpAt ?? null,
    history: o.history.map((h) => ({ status: h.status as OutreachStatus, at: h.at, note: h.note })),
  };
  const { next, changed } = applyStatusChange(state, input);
  if (changed) {
    o.set({ status: next.status, sentAt: next.sentAt, followUpAt: next.followUpAt, history: next.history });
    await o.save();
  }
  res.json({ outreach: toOutreachDTO(o) });
}

/* ─── Reminders & stats ────────────────────────────────────────────────────────── */

/** GET /reminders: follow-ups due today or overdue (plus the next `days` days), oldest first. */
export async function reminders(req: Request, res: Response) {
  const { days = 0, tz = 0 } = remindersQuerySchema.parse(req.query);
  const now = new Date();
  const bounds = dayBounds(now, tz);
  const until = new Date(bounds.end.getTime() + days * DAY_MS);
  const items = await OutreachModel.find({ userId: userId(req), status: { $in: OPEN_STATUSES }, followUpAt: { $ne: null, $lt: until } })
    .sort({ followUpAt: 1 })
    .limit(500);
  const contacts = await ContactModel.find({ userId: userId(req), _id: { $in: items.map((i) => i.contactId) } });
  const byId = new Map(contacts.map((c) => [c.id as string, c]));

  const list = items.map((o) => {
    const { state, daysOverdue } = reminderState(o.followUpAt!, bounds);
    const c = byId.get(String(o.contactId));
    return { outreach: toOutreachDTO(o), contact: c ? toContactDTO(c) : null, state, daysOverdue };
  });
  res.json({
    reminders: list,
    counts: {
      overdue: list.filter((r) => r.state === "overdue").length,
      due: list.filter((r) => r.state === "due").length,
      upcoming: list.filter((r) => r.state === "upcoming").length,
    },
  });
}

export async function stats(req: Request, res: Response) {
  const [contacts, outreach] = await Promise.all([
    ContactModel.find({ userId: userId(req) }, { verified: 1 }).lean(),
    OutreachModel.find({ userId: userId(req) }, { kind: 1, channel: 1, status: 1, sentAt: 1, followUpAt: 1, history: 1 }).lean(),
  ]);
  res.json(computeNetworkStats(contacts, outreach as unknown as StatsOutreach[]));
}

/* ─── Draft (AI, never sent) ───────────────────────────────────────────────────── */

export async function draft(req: Request, res: Response) {
  const input = req.body as DraftRequest;
  const ctx = await buildDraftContext(userId(req), input);
  const channel = input.channel ?? defaultChannel(input.kind);
  const result = await generateDraft(input.kind, input.tone, channel, ctx);
  res.json({
    ...result,
    context: {
      contact: ctx.contact ? { name: ctx.contact.name, company: ctx.contact.company } : null,
      job: ctx.job,
      usedProfile: { name: Boolean(ctx.sender.name), title: Boolean(ctx.sender.title), skills: ctx.sender.skills.length, experience: Boolean(ctx.sender.recentRole) },
    },
  });
}
