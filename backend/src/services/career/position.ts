/**
 * Position AI scoring: how a profile matches each role's COMMON requirements. Pure functions.
 *
 * This is a fit estimate against a stated requirement set (data/career/roleProfiles.ts, or the
 * skills real listings ask for). It is not a ranking against other candidates and not a
 * probability of being hired. Salary fields are never read here.
 */
import { ROLE_PROFILES, type RoleProfile } from "../../data/career/roleProfiles.js";
import { findTerms, textMentions } from "../keywords.service.js";

export const WEIGHTS = { core: 0.65, nice: 0.2, experience: 0.15 } as const;
/** Listings needed before market demand is shown or used. */
export const MIN_LISTINGS = 20;

export type EvidenceSource = "profile" | "projects" | "resume";
export type CandidateEvidence = {
  /** Skill names from the profile. */
  profileSkills: string[];
  /** Project names, descriptions and tech from the profile. */
  projectsText: string;
  /** Latest resume text (from the most recent analysis), or "". */
  resumeText: string;
  /** Total years of experience from the profile, or null when not given. */
  experienceYears: number | null;
};

export type Requirement = { label: string; anyOf: string[] };
export type CoverageStat = { matched: number; total: number; percent: number };
export type ExperienceFit = {
  years: number | null;
  band: { min: number; max: number } | null;
  status: "unknown" | "below" | "within" | "above";
  score: number | null;
};
export type EvidenceItem = { skill: string; matchedAs: string; source: EvidenceSource; kind: "core" | "nice" };
export type GapItem = { skill: string; kind: "core" | "nice"; demand: number | null };
export type MarketStat = { listingCount: number; topSkills: { skill: string; share: number; youHave: boolean }[] };

export type RoleFit = {
  input: string;
  roleId: string | null;
  title: string;
  known: boolean;
  requirementsFrom: "role_profile" | "listings" | null;
  fit: number | null;
  core: CoverageStat;
  niceToHave: CoverageStat;
  experience: ExperienceFit;
  evidence: EvidenceItem[];
  gaps: GapItem[];
  market: MarketStat | null;
  responsibilities: string[];
};

export type ListingText = { title: string; skills: string[]; description: string };

/* ─── Roles ─────────────────────────────────────────────────────────────────── */

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9+#/.\s-]/g, " ").replace(/\s+/g, " ").trim();
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const phraseIn = (text: string, phrase: string) => new RegExp(`(^|[^a-z0-9+#])${escapeRe(phrase)}(?=$|[^a-z0-9+#])`).test(text);
/** The generic SDE profile loses to a more specific match ("Frontend Software Engineer" → Frontend). */
const GENERIC = new Set(["software-engineer"]);

/** Finds the role profile for a free-text role ("Sr. React Developer" → Frontend Developer), or null. */
export function resolveRole(input: string, profiles: RoleProfile[] = ROLE_PROFILES): RoleProfile | null {
  const q = norm(input);
  if (!q) return null;
  const exact = profiles.find((p) => p.id === q || norm(p.title) === q);
  if (exact) return exact;
  let best: { p: RoleProfile; len: number; generic: boolean } | null = null;
  for (const p of profiles) {
    for (const alias of [norm(p.title), ...p.aliases]) {
      if (!phraseIn(q, alias)) continue;
      const cand = { p, len: alias.length, generic: GENERIC.has(p.id) };
      if (!best || (best.generic && !cand.generic) || (best.generic === cand.generic && cand.len > best.len)) best = cand;
    }
  }
  return best?.p ?? null;
}

/** Title regex sources for finding a role's listings. */
export function titlePatterns(role: RoleProfile): string[] {
  return [...new Set([norm(role.title), ...role.aliases])].map(escapeRe);
}

export const parseRequirement = (s: string): Requirement => {
  const anyOf = s.split("|").map((x) => x.trim()).filter(Boolean);
  return { label: anyOf.join(" / "), anyOf };
};

/* ─── Matching ──────────────────────────────────────────────────────────────── */

/** Which alternative of a requirement the candidate shows, and where. Profile skills win over projects over resume. */
export function matchRequirement(req: Requirement, ev: CandidateEvidence): { matchedAs: string; source: EvidenceSource } | null {
  const skillsText = ev.profileSkills.join(", ");
  const sources: [EvidenceSource, string][] = [
    ["profile", skillsText],
    ["projects", ev.projectsText],
    ["resume", ev.resumeText],
  ];
  for (const [source, text] of sources) {
    if (!text.trim()) continue;
    const hit = req.anyOf.find((alt) => textMentions(text, alt));
    if (hit) return { matchedAs: hit, source };
  }
  return null;
}

export const coverage = (matched: number, total: number): CoverageStat => ({
  matched,
  total,
  percent: total ? Math.round((matched / total) * 100) : 0,
});

export function experienceFit(years: number | null, band: { min: number; max: number } | null): ExperienceFit {
  if (years == null || !band) return { years, band, status: "unknown", score: null };
  if (years < band.min) return { years, band, status: "below", score: Math.max(0, Math.round(100 - (band.min - years) * 35)) };
  if (years > band.max) return { years, band, status: "above", score: 100 };
  return { years, band, status: "within", score: 100 };
}

/** Weighted fit 0–100. Unknown experience is left out and the other weights rescaled, not guessed. */
export function fitScore(corePct: number, nicePct: number, expScore: number | null, hasNice = true): number {
  const parts: [number, number][] = [[WEIGHTS.core, corePct]];
  if (hasNice) parts.push([WEIGHTS.nice, nicePct]);
  if (expScore !== null) parts.push([WEIGHTS.experience, expScore]);
  const w = parts.reduce((s, [wt]) => s + wt, 0);
  return Math.round(parts.reduce((s, [wt, v]) => s + wt * v, 0) / w);
}

/* ─── Market (real listings) ────────────────────────────────────────────────── */

const listingText = (l: ListingText) => `${l.title}\n${l.skills.join(", ")}\n${l.description}`;

/** Share of listings mentioning each requirement, and the skills listings ask for most. Null below MIN_LISTINGS. */
export function marketDemand(listings: ListingText[], requirements: Requirement[], ev: CandidateEvidence | null, top = 10) {
  if (listings.length < MIN_LISTINGS) return null;
  const texts = listings.map(listingText);
  const reqShare = new Map<string, number>();
  for (const r of requirements) {
    const n = texts.filter((t) => r.anyOf.some((alt) => textMentions(t, alt))).length;
    reqShare.set(r.label, n / texts.length);
  }
  const counts = new Map<string, number>();
  for (const t of texts) for (const term of new Set(findTerms(t))) counts.set(term, (counts.get(term) ?? 0) + 1);
  const topSkills = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, top)
    .map(([skill, n]) => ({
      skill,
      share: Math.round((n / texts.length) * 100),
      youHave: ev ? matchRequirement({ label: skill, anyOf: [skill] }, ev) !== null : false,
    }));
  return { listingCount: listings.length, reqShare, topSkills, counts };
}

/* ─── Fit per role ──────────────────────────────────────────────────────────── */

type RequirementSet = {
  roleId: string | null;
  title: string;
  core: Requirement[];
  nice: Requirement[];
  band: { min: number; max: number } | null;
  responsibilities: string[];
  from: "role_profile" | "listings";
};

export function evaluateRequirements(input: string, set: RequirementSet, ev: CandidateEvidence, listings: ListingText[] = []): RoleFit {
  const market = marketDemand(listings, [...set.core, ...set.nice], ev);
  const evidence: EvidenceItem[] = [];
  const gaps: GapItem[] = [];
  let coreHit = 0;
  let niceHit = 0;
  for (const [kind, reqs] of [["core", set.core], ["nice", set.nice]] as const) {
    for (const r of reqs) {
      const m = matchRequirement(r, ev);
      if (m) {
        evidence.push({ skill: r.label, kind, ...m });
        if (kind === "core") coreHit++;
        else niceHit++;
      } else {
        const share = market?.reqShare.get(r.label);
        gaps.push({ skill: r.label, kind, demand: share === undefined ? null : Math.round(share * 100) });
      }
    }
  }
  // Ranked by demand in real listings when known, then core before nice-to-have, then list order (stable sort).
  gaps.sort((a, b) => (b.demand ?? -1) - (a.demand ?? -1) || (a.kind === b.kind ? 0 : a.kind === "core" ? -1 : 1));

  const core = coverage(coreHit, set.core.length);
  const niceToHave = coverage(niceHit, set.nice.length);
  const experience = experienceFit(ev.experienceYears, set.band);
  return {
    input,
    roleId: set.roleId,
    title: set.title,
    known: true,
    requirementsFrom: set.from,
    fit: fitScore(core.percent, niceToHave.percent, experience.score, set.nice.length > 0),
    core,
    niceToHave,
    experience,
    evidence,
    gaps,
    market: market ? { listingCount: market.listingCount, topSkills: market.topSkills } : null,
    responsibilities: set.responsibilities,
  };
}

export const profileRequirements = (role: RoleProfile): RequirementSet => ({
  roleId: role.id,
  title: role.title,
  core: role.core.map(parseRequirement),
  nice: role.niceToHave.map(parseRequirement),
  band: role.experience,
  responsibilities: role.responsibilities,
  from: "role_profile",
});

/** For a role we have no profile for: requirements are what ≥ MIN_LISTINGS real listings ask for most. */
export function listingRequirements(title: string, listings: ListingText[]): RequirementSet | null {
  const m = marketDemand(listings, [], null, 30);
  if (!m) return null;
  const ranked = [...m.counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const share = (n: number) => n / m.listingCount;
  const core = ranked.filter(([, n]) => share(n) >= 0.3).slice(0, 8);
  const nice = ranked.filter(([s, n]) => share(n) >= 0.1 && !core.some(([c]) => c === s)).slice(0, 6);
  if (!core.length) return null;
  return {
    roleId: null,
    title,
    core: core.map(([s]) => parseRequirement(s)),
    nice: nice.map(([s]) => parseRequirement(s)),
    band: null,
    responsibilities: [],
    from: "listings",
  };
}

export function unknownRole(input: string): RoleFit {
  return {
    input,
    roleId: null,
    title: input,
    known: false,
    requirementsFrom: null,
    fit: null,
    core: coverage(0, 0),
    niceToHave: coverage(0, 0),
    experience: { years: null, band: null, status: "unknown", score: null },
    evidence: [],
    gaps: [],
    market: null,
    responsibilities: [],
  };
}

/** Fit for one requested role: role profile first, then real listings, else "unknown". */
export function evaluateRole(input: string, ev: CandidateEvidence, listings: ListingText[] = []): RoleFit {
  const role = resolveRole(input);
  if (role) return evaluateRequirements(input, profileRequirements(role), ev, listings);
  const fromListings = listingRequirements(input.trim(), listings);
  return fromListings ? evaluateRequirements(input, fromListings, ev, listings) : unknownRole(input);
}

export type BestFit = { roleId: string; title: string; fit: number; corePercent: number; matched: number };

/** Every role profile scored against the same evidence; highest fit first (ties: core coverage, then title). */
export function bestFitRoles(ev: CandidateEvidence, limit = 5): BestFit[] {
  return ROLE_PROFILES.map((r) => {
    const f = evaluateRequirements(r.title, profileRequirements(r), ev);
    return { roleId: r.id, title: r.title, fit: f.fit ?? 0, corePercent: f.core.percent, matched: f.evidence.length };
  })
    .sort((a, b) => b.fit - a.fit || b.corePercent - a.corePercent || a.title.localeCompare(b.title))
    .slice(0, limit);
}

/** Every skill name the summary may mention: requirement alternatives and evidence of the evaluated roles. */
export function allowedSkills(fits: RoleFit[]): Set<string> {
  const out = new Set<string>();
  for (const f of fits) {
    for (const e of f.evidence) for (const s of [e.skill, e.matchedAs, ...e.skill.split(" / ")]) out.add(s.toLowerCase());
    for (const g of f.gaps) for (const s of g.skill.split(" / ")) out.add(s.toLowerCase());
  }
  return out;
}

/** True when the text names no known skill outside `allowed`: the summary must not invent skills. */
export function mentionsOnly(text: string, allowed: Set<string>): boolean {
  return findTerms(text).every((t) => allowed.has(t.toLowerCase()) || PLAIN_WORDS.has(t));
}
/** Terms that are ordinary words in a summary ("collaborate", "communicate"), not skill claims. */
const PLAIN_WORDS = new Set(["Communication", "Collaboration", "Problem solving", "Ownership", "Leadership", "Mentoring"]);
