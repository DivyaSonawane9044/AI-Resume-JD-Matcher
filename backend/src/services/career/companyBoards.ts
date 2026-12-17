/**
 * "Direct from company": openings read from companies' own careers boards (their ATS: Greenhouse,
 * Lever, Ashby), grouped by company. Pure functions; the controller loads the listings.
 * People apply to these on the company's own site, not through a job board.
 */

export const COMPANY_BOARD_SOURCES = ["greenhouse", "lever", "ashby"] as const;
export type BoardSource = (typeof COMPANY_BOARD_SOURCES)[number];

export type BoardListing = {
  id: string;
  source: string;
  /** e.g. "greenhouse:stripe" */
  feed: string;
  title: string;
  skills: string[];
  location: string;
  company: { name: string; domain: string | null; logoUrl: string | null };
  originalUrl: string;
  applyUrl: string;
  postedAt: Date | null;
};

/** What "matching" means: phrases matched against the title, skills matched against the listing's skills. */
export type MatchTerms = { titlePhrases: string[]; skills: string[] };

export type CompanyJob = {
  id: string;
  title: string;
  location: string;
  postedAt: Date | null;
  applyUrl: string;
  originalUrl: string;
  matches: boolean;
};

export type CompanyGroup = {
  company: string;
  domain: string | null;
  logoUrl: string | null;
  source: string;
  openings: number;
  matchingOpenings: number;
  careersUrl: string | null;
  latestPostedAt: Date | null;
  /** Matching openings first, then the newest others. At most `jobsPerCompany`. */
  jobs: CompanyJob[];
};

const BOARD_HOSTS: Record<BoardSource, (token: string) => string> = {
  greenhouse: (t) => `https://boards.greenhouse.io/${t}`,
  lever: (t) => `https://jobs.lever.co/${t}`,
  ashby: (t) => `https://jobs.ashbyhq.com/${t}`,
};

const isBoardSource = (s: string): s is BoardSource => (COMPANY_BOARD_SOURCES as readonly string[]).includes(s);

function safeOrigin(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.origin : null;
  } catch {
    return null;
  }
}

/**
 * The company's careers board. From the feed token ("greenhouse:stripe" → https://boards.greenhouse.io/stripe),
 * falling back to the host of the listing's own URL.
 */
export function careersUrl(l: Pick<BoardListing, "source" | "feed" | "originalUrl">): string | null {
  const [provider, token] = l.feed.split(":");
  if (provider && token && isBoardSource(provider) && /^[\w.-]+$/.test(token)) return BOARD_HOSTS[provider](encodeURIComponent(token));
  return safeOrigin(l.originalUrl);
}

const words = (s: string) => s.toLowerCase().match(/[a-z0-9+#.]+/g) ?? [];
const norm = (s: string) => s.trim().toLowerCase();

/** Search box first; otherwise the user's profile (target roles + skills). */
export function buildMatchTerms(q: string | undefined, profile: { targetRoles: string[]; skills: string[] }): MatchTerms & { basis: "query" | "profile" | "none" } {
  const query = q?.trim();
  if (query) return { titlePhrases: [query], skills: [query], basis: "query" };
  const titlePhrases = profile.targetRoles.map((r) => r.trim()).filter(Boolean);
  const skills = profile.skills.map((s) => s.trim()).filter(Boolean);
  return { titlePhrases, skills, basis: titlePhrases.length || skills.length ? "profile" : "none" };
}

/** A title phrase matches when every word in it appears in the title; a skill matches a listed skill exactly (any case). */
export function jobMatches(job: Pick<BoardListing, "title" | "skills">, terms: MatchTerms): boolean {
  const titleWords = new Set(words(job.title));
  const phraseHit = terms.titlePhrases.some((p) => {
    const w = words(p);
    return w.length > 0 && w.every((x) => titleWords.has(x));
  });
  if (phraseHit) return true;
  const jobSkills = new Set(job.skills.map(norm));
  return terms.skills.some((s) => jobSkills.has(norm(s)));
}

const time = (d: Date | null) => (d ? new Date(d).getTime() : 0);

export function groupByCompany(listings: BoardListing[], terms: MatchTerms, { jobsPerCompany = 25 } = {}): CompanyGroup[] {
  const groups = new Map<string, { first: BoardListing; logoUrl: string | null; jobs: CompanyJob[] }>();
  for (const l of listings) {
    const name = l.company.name.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const entry = groups.get(key) ?? { first: l, logoUrl: null, jobs: [] };
    entry.logoUrl ??= l.company.logoUrl;
    entry.jobs.push({
      id: l.id,
      title: l.title,
      location: l.location,
      postedAt: l.postedAt,
      applyUrl: l.applyUrl,
      originalUrl: l.originalUrl,
      matches: jobMatches(l, terms),
    });
    groups.set(key, entry);
  }

  return [...groups.values()]
    .map(({ first, logoUrl, jobs }) => {
      const sorted = [...jobs].sort((a, b) => Number(b.matches) - Number(a.matches) || time(b.postedAt) - time(a.postedAt));
      const latest = jobs.reduce<Date | null>((acc, j) => (time(j.postedAt) > time(acc) ? j.postedAt : acc), null);
      return {
        company: first.company.name.trim(),
        domain: first.company.domain,
        logoUrl,
        source: first.source,
        openings: jobs.length,
        matchingOpenings: jobs.filter((j) => j.matches).length,
        careersUrl: careersUrl(first),
        latestPostedAt: latest,
        jobs: sorted.slice(0, jobsPerCompany),
      };
    })
    .sort(
      (a, b) =>
        b.matchingOpenings - a.matchingOpenings ||
        b.openings - a.openings ||
        time(b.latestPostedAt) - time(a.latestPostedAt) ||
        a.company.localeCompare(b.company),
    );
}
