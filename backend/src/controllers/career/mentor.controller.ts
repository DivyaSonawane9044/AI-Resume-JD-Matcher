import type { Request, Response } from "express";
import { Types, isValidObjectId } from "mongoose";
import { UserModel } from "../../models/User.js";
import { MentorProfileModel, type SlotDuration } from "../../models/career/MentorProfile.js";
import { MentorBookingModel, type BookingStatus } from "../../models/career/MentorBooking.js";
import {
  listMentorsQuerySchema,
  type BookSlotInput,
  type UpdateBookingInput,
  type UpsertMentorProfileInput,
} from "../../schemas/career/mentor.schema.js";
import {
  DEMO_MENTOR_MESSAGE,
  holdsSlot,
  normaliseSlots,
  openSlots,
  toBookingDTO,
  toOwnMentorDTO,
  toPublicMentorDTO,
  transitionError,
  type Slot,
} from "../../services/career/mentor.service.js";
import { escapeRegex } from "../../services/career/community.service.js";
import { AppError } from "../../utils/AppError.js";

async function loadUser(userId: string) {
  const user = await UserModel.findById(userId).select("name isDemo").lean();
  if (!user) throw AppError.unauthorized();
  return user;
}

const asSlots = (slots: { start: Date; durationMin: number }[]): Slot[] =>
  slots.map((s) => ({ start: new Date(s.start), durationMin: s.durationMin as SlotDuration }));

/** Future slot starts that are held by a requested/accepted booking, per mentor. */
async function takenByMentor(mentorIds: Types.ObjectId[], now: Date) {
  const rows = await MentorBookingModel.find({ mentorUserId: { $in: mentorIds }, holdsSlot: true, slotStart: { $gt: now } })
    .select("mentorUserId slotStart")
    .lean();
  const map = new Map<string, Date[]>();
  for (const r of rows) {
    const key = String(r.mentorUserId);
    map.set(key, [...(map.get(key) ?? []), r.slotStart]);
  }
  return map;
}

/** GET /api/mentors: active mentors with at least one open future slot. */
export async function listMentors(req: Request, res: Response) {
  const { expertise, language, q } = listMentorsQuerySchema.parse(req.query);
  const now = new Date();
  const filter: Record<string, unknown> = { active: true, "slots.start": { $gt: now } };
  if (expertise) filter.expertise = new RegExp(`^${escapeRegex(expertise)}$`, "i");
  if (language) filter.languages = new RegExp(`^${escapeRegex(language)}$`, "i");
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ displayName: rx }, { headline: rx }, { bio: rx }, { expertise: rx }];
  }
  const profiles = await MentorProfileModel.find(filter).sort({ updatedAt: -1 }).limit(200).lean();
  const taken = await takenByMentor(profiles.map((p) => p.userId), now);
  const mentors = profiles
    .map((p) => toPublicMentorDTO(p, openSlots(asSlots(p.slots), taken.get(String(p.userId)) ?? [], now), req.userId!))
    .filter((m) => m.openSlots.length > 0)
    .sort((a, b) => new Date(a.nextSlot!).getTime() - new Date(b.nextSlot!).getTime());

  // Facets so the filters only offer values that exist.
  const facet = (pick: (m: (typeof mentors)[number]) => string[]) =>
    [...new Set(mentors.flatMap(pick).map((s) => s.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  res.json({ mentors, facets: { expertise: facet((m) => m.expertise), languages: facet((m) => m.languages) } });
}

/** GET /api/mentors/:userId */
export async function getMentor(req: Request, res: Response) {
  const id = req.params.userId as string;
  if (!isValidObjectId(id)) throw AppError.notFound("Mentor not found.");
  const profile = await MentorProfileModel.findOne({ userId: id }).lean();
  if (!profile || (!profile.active && String(profile.userId) !== req.userId)) throw AppError.notFound("Mentor not found.");
  const now = new Date();
  const taken = await takenByMentor([profile.userId], now);
  res.json({ mentor: toPublicMentorDTO(profile, openSlots(asSlots(profile.slots), taken.get(id) ?? [], now), req.userId!) });
}

/** GET /api/mentors/me/profile: the caller's own mentor profile (with meeting link) or null. */
export async function getMyProfile(req: Request, res: Response) {
  const [profile, user] = await Promise.all([MentorProfileModel.findOne({ userId: req.userId }).lean(), loadUser(req.userId!)]);
  if (!profile) {
    res.json({ profile: null, canMentor: !user.isDemo, suggestedName: user.name });
    return;
  }
  const taken = await takenByMentor([profile.userId], new Date());
  res.json({ profile: toOwnMentorDTO(profile, taken.get(String(profile.userId)) ?? []), canMentor: !user.isDemo, suggestedName: user.name });
}

/** PUT /api/mentors/me/profile: become a mentor or update the profile and slots. */
export async function upsertMyProfile(req: Request, res: Response) {
  const user = await loadUser(req.userId!);
  if (user.isDemo) throw new AppError(403, DEMO_MENTOR_MESSAGE, "DEMO_READ_ONLY");
  const input = req.body as UpsertMentorProfileInput;
  const now = new Date();
  const result = normaliseSlots(asSlots(input.slots), now);
  if ("error" in result) throw AppError.badRequest(result.error, [{ path: "slots", message: result.error }]);

  const profile = await MentorProfileModel.findOneAndUpdate(
    { userId: req.userId },
    { $set: { ...input, slots: result.slots }, $setOnInsert: { userId: req.userId } },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
  ).lean();
  const taken = await takenByMentor([profile.userId], now);
  res.json({ profile: toOwnMentorDTO(profile, taken.get(String(profile.userId)) ?? []), canMentor: true, suggestedName: user.name });
}

/** POST /api/mentors/:userId/book */
export async function book(req: Request, res: Response) {
  const mentorId = req.params.userId as string;
  if (!isValidObjectId(mentorId)) throw AppError.notFound("Mentor not found.");
  if (mentorId === req.userId) throw AppError.badRequest("You can't book a session with yourself.");
  const mentee = await loadUser(req.userId!);
  if (mentee.isDemo) throw new AppError(403, DEMO_MENTOR_MESSAGE, "DEMO_READ_ONLY");

  const input = req.body as BookSlotInput;
  const now = new Date();
  const profile = await MentorProfileModel.findOne({ userId: mentorId, active: true }).lean();
  if (!profile) throw AppError.notFound("This mentor isn't taking bookings right now.");
  const slot = profile.slots.find((s) => new Date(s.start).getTime() === input.slotStart.getTime());
  if (!slot) throw AppError.badRequest("That slot isn't offered any more. Pick another time.");
  if (slot.start.getTime() <= now.getTime()) throw AppError.badRequest("That slot has already passed. Pick another time.");

  const existing = await MentorBookingModel.exists({ mentorUserId: mentorId, slotStart: slot.start, holdsSlot: true });
  if (existing) throw AppError.conflict("Someone has just requested that slot. Pick another time.");

  try {
    const booking = await MentorBookingModel.create({
      userId: req.userId,
      mentorUserId: mentorId,
      menteeName: mentee.name,
      mentorName: profile.displayName,
      slotStart: slot.start,
      durationMin: slot.durationMin,
      topic: input.topic,
      message: input.message,
      status: "requested",
      holdsSlot: true,
    });
    res.status(201).json({ booking: toBookingDTO(booking.toObject(), req.userId!, null) });
  } catch (err) {
    // Two requests for the same slot at the same moment: the unique partial index lets only one in.
    if ((err as { code?: number })?.code === 11000) throw AppError.conflict("Someone has just requested that slot. Pick another time.");
    throw err;
  }
}

async function meetingLinks(mentorIds: string[]) {
  const rows = await MentorProfileModel.find({ userId: { $in: [...new Set(mentorIds)] } }).select("userId meetingLink").lean();
  return new Map(rows.map((r) => [String(r.userId), r.meetingLink]));
}

/** GET /api/mentors/me/bookings: sessions I requested and requests made to me. */
export async function myBookings(req: Request, res: Response) {
  const uid = new Types.ObjectId(req.userId);
  const [asMentee, asMentor] = await Promise.all([
    MentorBookingModel.find({ userId: uid }).sort({ slotStart: -1 }).limit(200).lean(),
    MentorBookingModel.find({ mentorUserId: uid }).sort({ slotStart: -1 }).limit(200).lean(),
  ]);
  const links = await meetingLinks([...asMentee, ...asMentor].map((b) => String(b.mentorUserId)));
  const dto = (b: (typeof asMentee)[number]) => toBookingDTO(b, req.userId!, links.get(String(b.mentorUserId)) ?? null);
  res.json({ asMentee: asMentee.map(dto), asMentor: asMentor.map(dto) });
}

/** PATCH /api/mentors/bookings/:id {status?, mentorNote?} */
export async function updateBooking(req: Request, res: Response) {
  const id = req.params.id as string;
  if (!isValidObjectId(id)) throw AppError.notFound("Booking not found.");
  const booking = await MentorBookingModel.findById(id);
  if (!booking) throw AppError.notFound("Booking not found.");
  const isMentor = String(booking.mentorUserId) === req.userId;
  const isMentee = String(booking.userId) === req.userId;
  if (!isMentor && !isMentee) throw AppError.notFound("Booking not found.");

  const { status, mentorNote } = req.body as UpdateBookingInput;
  if (mentorNote !== undefined && !isMentor) throw AppError.forbidden("Only the mentor can add a note.");

  const from = booking.status as BookingStatus;
  if (status && status !== from) {
    const problem = transitionError(isMentor ? "mentor" : "mentee", from, status, booking.slotStart, new Date());
    if (problem) throw AppError.conflict(problem);
    // Conditional write: if the other side changed it meanwhile, nothing is overwritten.
    const updated = await MentorBookingModel.findOneAndUpdate(
      { _id: booking._id, status: from },
      { $set: { status, holdsSlot: holdsSlot(status), ...(mentorNote !== undefined ? { mentorNote } : {}) } },
      { returnDocument: "after" },
    ).lean();
    if (!updated) throw AppError.conflict("This booking was just changed. Reload and try again.");
    const links = await meetingLinks([String(updated.mentorUserId)]);
    res.json({ booking: toBookingDTO(updated, req.userId!, links.get(String(updated.mentorUserId)) ?? null) });
    return;
  }

  if (mentorNote !== undefined) booking.mentorNote = mentorNote;
  await booking.save();
  const links = await meetingLinks([String(booking.mentorUserId)]);
  res.json({ booking: toBookingDTO(booking.toObject(), req.userId!, links.get(String(booking.mentorUserId)) ?? null) });
}

