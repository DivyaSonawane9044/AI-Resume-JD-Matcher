import type { MockReason } from "./api";

/* ─── Recruiter Connect (/api/network) ──────────────────────────────────────────── */

export const OUTREACH_KINDS = [
  "connection_request",
  "application_follow_up",
  "referral_request",
  "hiring_manager_intro",
  "thank_you",
  "interview_follow_up",
] as const;
export type OutreachKind = (typeof OUTREACH_KINDS)[number];

export const KIND_LABELS: Record<OutreachKind, string> = {
  connection_request: "Connection request",
  application_follow_up: "Application follow-up",
  referral_request: "Referral request",
  hiring_manager_intro: "Hiring manager intro",
  thank_you: "Thank-you note",
  interview_follow_up: "Interview follow-up",
};

export const OUTREACH_CHANNELS = ["email", "linkedin", "other"] as const;
export type OutreachChannel = (typeof OUTREACH_CHANNELS)[number];
export const CHANNEL_LABELS: Record<OutreachChannel, string> = { email: "Email", linkedin: "LinkedIn", other: "Other" };

export const OUTREACH_STATUSES = ["draft", "sent", "replied", "no_response", "closed"] as const;
export type OutreachStatus = (typeof OUTREACH_STATUSES)[number];
export const STATUS_LABELS: Record<OutreachStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  replied: "Replied",
  no_response: "No response",
  closed: "Closed",
};

export const DRAFT_TONES = ["professional", "friendly", "concise"] as const;
export type DraftTone = (typeof DRAFT_TONES)[number];
export const TONE_LABELS: Record<DraftTone, string> = { professional: "Professional", friendly: "Friendly", concise: "Concise" };

/** LinkedIn's limit for a personalised connection note. */
export const LINKEDIN_NOTE_LIMIT = 300;

export type Contact = {
  id: string;
  name: string;
  role: string;
  company: string;
  specialisation: string;
  profileUrl: string;
  email: string;
  source: string;
  verified: boolean;
  verifiedAt: string | null;
  tags: string[];
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type ContactInput = {
  name: string;
  role?: string;
  company?: string;
  specialisation?: string;
  profileUrl?: string;
  email?: string;
  source?: string;
  verified?: boolean;
  tags?: string[];
  notes?: string;
};

export type OutreachHistoryEntry = { status: OutreachStatus; at: string; note: string };

export type Outreach = {
  id: string;
  contactId: string;
  applicationId: string | null;
  jobId: string | null;
  kind: OutreachKind;
  channel: OutreachChannel;
  subject: string;
  message: string;
  status: OutreachStatus;
  sentAt: string | null;
  followUpAt: string | null;
  history: OutreachHistoryEntry[];
  createdAt: string;
  updatedAt: string;
};

export type OutreachInput = {
  contactId: string;
  kind: OutreachKind;
  channel?: OutreachChannel;
  applicationId?: string | null;
  jobId?: string | null;
  subject?: string;
  message?: string;
  followUpAt?: string | null;
};

export type OutreachPatch = Partial<Omit<OutreachInput, "contactId">>;

export type StatusChange = { status: OutreachStatus; note?: string; followUpAt?: string | null };

export type ReminderState = "overdue" | "due" | "upcoming";
export type Reminder = { outreach: Outreach; contact: Contact | null; state: ReminderState; daysOverdue: number };
export type RemindersResponse = { reminders: Reminder[]; counts: Record<ReminderState, number> };

export type RateBucket = { sent: number; replied: number; replyRate: number | null; sampleSize: number; enoughData: boolean };
export type NetworkStats = {
  totals: {
    contacts: number;
    confirmedContacts: number;
    outreach: number;
    drafts: number;
    sent: number;
    replied: number;
    awaitingReply: number;
    overdueFollowUps: number;
  };
  overall: RateBucket;
  byKind: (RateBucket & { key: OutreachKind; total: number })[];
  byChannel: (RateBucket & { key: OutreachChannel; total: number })[];
  minSample: number;
};

export type DraftRequest = {
  kind: OutreachKind;
  tone: DraftTone;
  channel?: OutreachChannel;
  contactId?: string;
  applicationId?: string;
  jobId?: string;
  extra?: string;
};

export type DraftResponse = {
  draft: {
    kind: OutreachKind;
    channel: OutreachChannel;
    tone: DraftTone;
    subject: string;
    message: string;
    maxLength: number | null;
    length: number;
    placeholders: string[];
    warnings: string[];
  };
  source: "gemini" | "mock";
  mockReason: MockReason | null;
  model: string | null;
  cached: boolean;
  context: { contact: { name: string; company: string } | null; job: { title: string; company: string } | null };
};

/* ─── Apply hub (/api/platforms) ───────────────────────────────────────────────── */

export type PlatformCategory = "job_board" | "tech" | "startup" | "remote" | "internship" | "fresher" | "government" | "company";
export type ExperienceLevel = "student" | "fresher" | "experienced" | "senior";
export type PlatformRegion = "india" | "global" | "remote" | "us" | "europe";

export type PlatformSearch = { url: string; urlNoLocation?: string; homeUrl: string };

export type Platform = {
  id: string;
  name: string;
  domain: string;
  logoUrl: string | null;
  categories: PlatformCategory[];
  experienceLevels: ExperienceLevel[];
  regions: PlatformRegion[];
  locations: string[];
  description: string;
  howToApply: string[];
  searchUrl: string;
  usesRole: boolean;
  usesLocation: boolean;
  search: PlatformSearch;
  linkCheck: { status: "verified" | "unverified"; checkedOn: string; note?: string };
};

export type Facet<T extends string> = { id: T; label: string };

export type PlatformsResponse = {
  platforms: Platform[];
  total: number;
  query: {
    role: string;
    roleSource: "query" | "profile" | "none";
    location: string;
    locationSource: "query" | "profile" | "none";
    profileRole: string;
    profileLocation: string;
  };
  facets: {
    categories: Facet<PlatformCategory>[];
    experienceLevels: Facet<ExperienceLevel>[];
    regions: Facet<PlatformRegion>[];
  };
};
