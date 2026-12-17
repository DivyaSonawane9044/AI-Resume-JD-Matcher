/**
 * Builds the initial sections of a new resume: blank, from the user's Profile, or from an uploaded
 * resume (via the profile-import parser). Only the user's own data is used; nothing is invented.
 */
import { randomUUID } from "node:crypto";
import type { AiProfile } from "../../schemas/profile.schema.js";
import type { ProfileData } from "../../models/Profile.js";
import {
  sectionsSchema,
  type EntryItem,
  type ResumeSection,
  type SectionType,
  type SkillGroup,
} from "../../schemas/resume.schema.js";
import { parseHeader, splitSections, stripBullet } from "../profileImport.js";
import { templateMeta } from "./templates.js";

export const newId = () => randomUUID().replace(/-/g, "").slice(0, 12);

export const DEFAULT_TITLES: Record<SectionType, string> = {
  header: "Header",
  headline: "Headline",
  summary: "Summary",
  experience: "Experience",
  internships: "Internships",
  skills: "Skills",
  education: "Education",
  projects: "Projects",
  certifications: "Certifications",
  achievements: "Achievements",
  languages: "Languages",
  publications: "Publications",
  volunteer: "Volunteer Experience",
  awards: "Awards",
  custom: "Additional Information",
};

/** Skills a recruiter reads as soft skills; everything else is grouped as technical. */
const SOFT_SKILLS = new Set(
  [
    "communication",
    "collaboration",
    "leadership",
    "problem solving",
    "teamwork",
    "mentoring",
    "time management",
    "adaptability",
    "ownership",
    "critical thinking",
    "creativity",
    "stakeholder management",
    "presentation",
    "public speaking",
    "negotiation",
    "attention to detail",
    "agile",
  ].map((s) => s.toLowerCase()),
);
export const isSoftSkill = (s: string) => SOFT_SKILLS.has(s.trim().toLowerCase());

const TAG_RE = /<[^>]*>/g;
/** Plain, trimmed and capped: profile and parsed text is reused as-is, never rewritten. */
const clip = (s: string | null | undefined, n: number) => (s ?? "").replace(TAG_RE, "").trim().slice(0, n);
const date = (s: string | null | undefined) => {
  const v = (s ?? "").trim();
  return /^(19|20)\d{2}(-(0[1-9]|1[0-2]))?$/.test(v) ? v : "";
};
const https = (s: string | null | undefined) => {
  const v = clip(s, 300);
  if (!v) return "";
  const withScheme = /^https?:\/\//i.test(v) ? v.replace(/^http:/i, "https:") : `https://${v}`;
  try {
    return new URL(withScheme).protocol === "https:" ? withScheme : "";
  } catch {
    return "";
  }
};

export function entry(over: Partial<EntryItem> = {}): EntryItem {
  return {
    id: newId(),
    title: "",
    subtitle: "",
    location: "",
    startDate: "",
    endDate: "",
    current: false,
    url: "",
    description: "",
    bullets: [],
    tags: [],
    ...over,
  };
}

export function section(type: SectionType, items: ResumeSection["items"] = [], title = DEFAULT_TITLES[type]): ResumeSection {
  return { id: newId(), type, title, visible: true, items } as ResumeSection;
}

/** Short achievements are a title line; long ones keep their full text as the description. */
const achievement = (a: string) => (a.trim().length <= 120 ? entry({ title: clip(a, 120) }) : entry({ description: clip(a, 1500) }));

function skillGroups(skills: string[]): SkillGroup[] {
  const unique = [...new Map(skills.map((s) => [s.toLowerCase(), clip(s, 60)])).values()].filter(Boolean);
  return [
    { id: newId(), label: "Technical", skills: unique.filter((s) => !isSoftSkill(s)).slice(0, 40) },
    { id: newId(), label: "Soft skills", skills: unique.filter(isSoftSkill).slice(0, 40) },
  ];
}

/** Orders sections by the template's default order (unknown types keep their relative order at the end). */
export function orderSections(sections: ResumeSection[], templateId: string): ResumeSection[] {
  const order = templateMeta(templateId).sectionOrder;
  const rank = (s: ResumeSection) => {
    const i = order.indexOf(s.type);
    return i === -1 ? order.length : i;
  };
  return sections.map((s, i) => ({ s, i })).sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i).map(({ s }) => s);
}

/** Validates through the same schema as PATCH, so a created resume is always one the editor can save. */
function finish(sections: ResumeSection[], templateId: string): ResumeSection[] {
  return sectionsSchema.parse(orderSections(sections, templateId));
}

/* ─── Blank ────────────────────────────────────────────────────────────────── */

export function blankSections(templateId: string, account?: { name?: string; email?: string }): ResumeSection[] {
  return finish(
    [
      section("header", [{ id: newId(), fullName: clip(account?.name, 80), email: clip(account?.email, 160), phone: "", location: "", linkedinUrl: "", githubUrl: "", websiteUrl: "" }]),
      section("headline", [{ id: newId(), text: "" }]),
      section("summary", [{ id: newId(), text: "" }]),
      section("experience", [entry()]),
      section("skills", skillGroups([])),
      section("education", [entry()]),
      section("projects", []),
    ],
    templateId,
  );
}

/* ─── From the profile ─────────────────────────────────────────────────────── */

type ProfileEntry = ProfileData["experience"][number];
const fromProfileEntry = (e: ProfileEntry): EntryItem =>
  entry({
    title: clip(e.title, 120),
    subtitle: clip(e.company, 120),
    location: clip(e.location, 120),
    startDate: date(e.startDate),
    endDate: e.current ? "" : date(e.endDate),
    current: !!e.current,
    bullets: (e.bullets ?? []).map((b) => clip(b, 400)).filter(Boolean).slice(0, 12),
  });

export function sectionsFromProfile(p: Pick<ProfileData, "personal" | "professional" | "preferences" | "education" | "certifications" | "skills" | "experience" | "internships" | "projects" | "achievements">, templateId: string, targetRole = ""): ResumeSection[] {
  const headline = clip(p.professional.currentTitle || targetRole || p.preferences.targetRoles[0], 1500);
  const out: ResumeSection[] = [
    section("header", [
      {
        id: newId(),
        fullName: clip(p.personal.fullName, 80),
        email: clip(p.personal.email, 160),
        phone: clip(p.personal.phone, 30),
        location: clip(p.personal.city, 120),
        linkedinUrl: https(p.personal.linkedinUrl),
        githubUrl: https(p.personal.githubUrl),
        websiteUrl: https(p.personal.portfolioUrl),
      },
    ]),
    section("headline", [{ id: newId(), text: headline }]),
    // Profiles have no summary: the user writes one (or accepts an AI suggestion). Never invented here.
    section("summary", [{ id: newId(), text: "" }]),
    section("experience", p.experience.slice(0, 30).map(fromProfileEntry)),
    section("skills", skillGroups(p.skills.map((s) => s.name))),
    section(
      "education",
      p.education.slice(0, 30).map((e) =>
        entry({
          title: clip(e.qualification, 120),
          subtitle: clip(e.institution, 120),
          endDate: e.graduationYear ? String(e.graduationYear) : "",
          description: e.grade ? clip(`Grade: ${e.grade}`, 1500) : "",
        }),
      ),
    ),
    section(
      "projects",
      p.projects.slice(0, 30).map((pr) =>
        entry({ title: clip(pr.name, 120), description: clip(pr.description, 1500), tags: pr.tech.map((t) => clip(t, 60)).filter(Boolean).slice(0, 20), url: https(pr.url) }),
      ),
    ),
  ];
  if (p.internships.length) out.push(section("internships", p.internships.slice(0, 30).map(fromProfileEntry)));
  if (p.certifications.length)
    out.push(
      section(
        "certifications",
        p.certifications.slice(0, 30).map((c) => entry({ title: clip(c.name, 120), subtitle: clip(c.issuer, 120), endDate: c.year ? String(c.year) : "", url: https(c.url) })),
      ),
    );
  if (p.achievements.length) out.push(section("achievements", p.achievements.slice(0, 30).map(achievement)));
  return finish(out, templateId);
}

/* ─── From an uploaded resume ──────────────────────────────────────────────── */

export function sectionsFromImport(ai: AiProfile, resumeText: string, templateId: string): ResumeSection[] {
  const { header, sections } = splitSections(resumeText);
  const parsedHeader = parseHeader(header, resumeText);
  const summary = (sections.summary ?? []).map(stripBullet).join(" ");
  const toEntry = (e: AiProfile["experience"][number]) =>
    entry({
      title: clip(e.title, 120),
      subtitle: clip(e.company, 120),
      location: clip(e.location, 120),
      startDate: date(e.startDate),
      endDate: e.current ? "" : date(e.endDate),
      current: !!e.current,
      bullets: e.bullets.map((b) => clip(b, 400)).filter(Boolean).slice(0, 12),
    });

  const out: ResumeSection[] = [
    section("header", [
      {
        id: newId(),
        fullName: clip(ai.personal.fullName || parsedHeader.fullName, 80),
        email: clip(ai.personal.email, 160),
        phone: clip(ai.personal.phone, 30),
        location: clip(ai.personal.city || parsedHeader.city, 120),
        linkedinUrl: https(ai.personal.linkedinUrl),
        githubUrl: https(ai.personal.githubUrl),
        websiteUrl: https(ai.personal.portfolioUrl),
      },
    ]),
    section("headline", [{ id: newId(), text: clip(ai.professional.currentTitle || parsedHeader.title, 1500) }]),
    section("summary", [{ id: newId(), text: clip(summary, 1500) }]),
    section("experience", ai.experience.slice(0, 30).map(toEntry)),
    section("skills", skillGroups(ai.skills)),
    section(
      "education",
      ai.education.slice(0, 30).map((e) =>
        entry({
          title: clip(e.qualification, 120),
          subtitle: clip(e.institution, 120),
          endDate: e.graduationYear ? String(e.graduationYear) : "",
          description: e.grade ? clip(`Grade: ${e.grade}`, 1500) : "",
        }),
      ),
    ),
    section(
      "projects",
      ai.projects.slice(0, 30).map((pr) => entry({ title: clip(pr.name, 120), description: clip(pr.description, 1500), tags: pr.tech.map((t) => clip(t, 60)).slice(0, 20), url: https(pr.url) })),
    ),
  ];
  if (ai.internships.length) out.push(section("internships", ai.internships.slice(0, 30).map(toEntry)));
  if (ai.certifications.length)
    out.push(section("certifications", ai.certifications.slice(0, 30).map((c) => entry({ title: clip(c.name, 120), subtitle: clip(c.issuer, 120), endDate: c.year ? String(c.year) : "", url: https(c.url) }))));
  if (ai.achievements.length) out.push(section("achievements", ai.achievements.slice(0, 30).map(achievement)));
  return finish(out, templateId);
}
