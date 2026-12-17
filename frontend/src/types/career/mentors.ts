export const SLOT_DURATIONS = [15, 30, 45, 60] as const;
export type SlotDuration = (typeof SLOT_DURATIONS)[number];

export const MENTOR_LIMITS = { displayName: 80, headline: 140, expertise: 8, bio: 1500, languages: 6, slots: 40, topic: 140, message: 1000, mentorNote: 1000 } as const;

export type MentorSlot = { start: string; durationMin: SlotDuration };

export type PublicMentor = {
  userId: string;
  displayName: string;
  headline: string;
  expertise: string[];
  yearsExperience: number;
  bio: string;
  languages: string[];
  timezone: string;
  openSlots: MentorSlot[];
  nextSlot: string | null;
  isMe: boolean;
};

export type OwnMentorProfile = Omit<PublicMentor, "openSlots" | "nextSlot" | "isMe"> & {
  slots: (MentorSlot & { booked: boolean })[];
  meetingLink: string;
  active: boolean;
  updatedAt: string | null;
};

export type MyMentorProfileResponse = { profile: OwnMentorProfile | null; canMentor: boolean; suggestedName: string };

export type MentorProfileInput = {
  displayName: string;
  headline: string;
  expertise: string[];
  yearsExperience: number;
  bio: string;
  languages: string[];
  timezone: string;
  slots: MentorSlot[];
  meetingLink: string;
  active: boolean;
};

export const BOOKING_STATUSES = ["requested", "accepted", "declined", "cancelled", "completed"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export type MentorBooking = {
  id: string;
  role: "mentor" | "mentee";
  mentorUserId: string;
  mentorName: string;
  menteeName: string;
  slotStart: string;
  durationMin: SlotDuration;
  topic: string;
  message: string;
  status: BookingStatus;
  mentorNote: string;
  /** Only present for the mentee once the mentor has accepted (always for the mentor). */
  meetingLink: string | null;
  createdAt: string;
  updatedAt: string;
};

export type MyBookings = { asMentee: MentorBooking[]; asMentor: MentorBooking[] };
export type MentorFilters = { expertise: string; language: string; q: string };
export type MentorDirectory = { mentors: PublicMentor[]; facets: { expertise: string[]; languages: string[] } };
