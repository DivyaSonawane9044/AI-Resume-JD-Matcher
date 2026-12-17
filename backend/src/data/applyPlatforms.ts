/**
 * "Apply from one place": a curated, factual directory of REAL job platforms.
 *
 * We never apply on the user's behalf and never call these sites. Each entry only says how to
 * build a link to the platform's OWN public search page, prefilled with a role and location.
 *
 * Search URL templates use these tokens:
 *   {role} / {location}           → encodeURIComponent(value)        (query-string patterns)
 *   {roleSlug} / {locationSlug}   → "react-developer" / "new-delhi"   (path patterns)
 *
 * `linkCheck` records what `curl` returned for the pattern on the date shown (a real browser
 * User-Agent, following redirects). "unverified" means the site's bot protection answered
 * 403/429 to curl, so the pattern could not be confirmed automatically; it is the site's
 * documented/public pattern and opens normally in a browser.
 */
import type { CompanyBoard } from "./jobSources.js";

export const PLATFORM_CATEGORIES = ["job_board", "tech", "startup", "remote", "internship", "fresher", "government", "company"] as const;
export type PlatformCategory = (typeof PLATFORM_CATEGORIES)[number];

export const EXPERIENCE_LEVELS = ["student", "fresher", "experienced", "senior"] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];

export const PLATFORM_REGIONS = ["india", "global", "remote", "us", "europe"] as const;
export type PlatformRegion = (typeof PLATFORM_REGIONS)[number];

export const CATEGORY_LABELS: Record<PlatformCategory, string> = {
  job_board: "Job boards",
  tech: "Tech jobs",
  startup: "Startups",
  remote: "Remote",
  internship: "Internships",
  fresher: "Freshers",
  government: "Government",
  company: "Company career pages",
};

export const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  student: "Students",
  fresher: "Freshers (0-1 yr)",
  experienced: "Experienced (1-5 yrs)",
  senior: "Senior (5+ yrs)",
};

export const REGION_LABELS: Record<PlatformRegion, string> = {
  india: "India",
  global: "Global",
  remote: "Remote",
  us: "United States",
  europe: "Europe",
};

export type LinkCheck = {
  status: "verified" | "unverified";
  /** Date the pattern was checked with curl. */
  checkedOn: string;
  note?: string;
};

export type PlatformSearch = {
  /** Used when a role (and, if the template has location tokens, a location) is given. */
  url: string;
  /** Used when there is a role but no location. Defaults to `url` with location tokens filled with "". */
  urlNoLocation?: string;
  /** Used when there is no role (or the site has no search link, e.g. government recruitment pages). */
  homeUrl: string;
};

export type ApplyPlatform = {
  id: string;
  name: string;
  domain: string;
  categories: PlatformCategory[];
  experienceLevels: ExperienceLevel[];
  regions: PlatformRegion[];
  /** Human-readable coverage, e.g. "India", "Worldwide (remote)". */
  locations: string[];
  description: string;
  howToApply: string[];
  search: PlatformSearch;
  linkCheck: LinkCheck;
};

const CHECKED = "2026-12-16";
const ok = (note?: string): LinkCheck => ({ status: "verified", checkedOn: CHECKED, ...(note ? { note } : {}) });
const botBlocked = (code: number): LinkCheck => ({
  status: "unverified",
  checkedOn: CHECKED,
  note: `The site answered ${code} to an automated check (bot protection); the link opens normally in a browser.`,
});

const ALL_LEVELS: ExperienceLevel[] = ["fresher", "experienced", "senior"];

export const APPLY_PLATFORMS: ApplyPlatform[] = [
  {
    id: "linkedin",
    name: "LinkedIn Jobs",
    domain: "linkedin.com",
    categories: ["job_board"],
    experienceLevels: ["student", ...ALL_LEVELS],
    regions: ["india", "global", "remote"],
    locations: ["Worldwide", "India"],
    description:
      "The job board of the LinkedIn professional network. Some listings use LinkedIn's own Easy Apply form; others send you to the employer's career site.",
    howToApply: [
      "Sign in and make sure your profile headline, experience and skills are up to date: recruiters see it when you apply.",
      "Search by role and location, then narrow with the Date posted, Experience level and Remote filters.",
      "Use Easy Apply where offered, or follow the Apply button to the company's own site.",
      "Turn on a job alert for the search so new listings come to you.",
    ],
    search: {
      url: "https://www.linkedin.com/jobs/search?keywords={role}&location={location}",
      urlNoLocation: "https://www.linkedin.com/jobs/search?keywords={role}",
      homeUrl: "https://www.linkedin.com/jobs/",
    },
    linkCheck: ok("200 for /jobs/search?keywords=…&location=… (the trailing-slash variant is rate limited for bots)."),
  },
  {
    id: "naukri",
    name: "Naukri",
    domain: "naukri.com",
    categories: ["job_board"],
    experienceLevels: ALL_LEVELS,
    regions: ["india"],
    locations: ["India"],
    description: "One of India's largest job portals, run by Info Edge. Recruiters also search its resume database directly.",
    howToApply: [
      "Register and upload your resume; fill in key skills, current location, notice period and expected salary.",
      "Search by role and city and use the Experience, Salary and Freshness filters.",
      "Apply on Naukri, or on the company site when the listing links out.",
      "Update your profile regularly: recently updated profiles show up higher in recruiter searches.",
    ],
    search: {
      url: "https://www.naukri.com/{roleSlug}-jobs-in-{locationSlug}?k={role}&l={location}",
      urlNoLocation: "https://www.naukri.com/{roleSlug}-jobs?k={role}",
      homeUrl: "https://www.naukri.com/",
    },
    linkCheck: ok(),
  },
  {
    id: "indeed-in",
    name: "Indeed India",
    domain: "in.indeed.com",
    categories: ["job_board"],
    experienceLevels: ALL_LEVELS,
    regions: ["india"],
    locations: ["India"],
    description: "Indeed's Indian site: a job search engine that lists jobs posted on Indeed and jobs collected from employer career sites.",
    howToApply: [
      "Create an Indeed account and upload a resume (or build an Indeed resume).",
      "Search by job title and city.",
      "Use “Apply now” for Indeed-hosted applications, or “Apply on company site”.",
      "Answer any screening questions honestly; they filter applications.",
    ],
    search: {
      url: "https://in.indeed.com/jobs?q={role}&l={location}",
      urlNoLocation: "https://in.indeed.com/jobs?q={role}",
      homeUrl: "https://in.indeed.com/",
    },
    linkCheck: botBlocked(403),
  },
  {
    id: "indeed",
    name: "Indeed (global)",
    domain: "indeed.com",
    categories: ["job_board"],
    experienceLevels: ALL_LEVELS,
    regions: ["global", "us", "remote"],
    locations: ["United States", "Worldwide via country sites"],
    description: "Indeed's main site (US). Other countries have their own Indeed domains, such as uk.indeed.com.",
    howToApply: [
      "Create an Indeed account and upload a resume.",
      "Search by title and location; type “Remote” as the location for remote roles.",
      "Apply on Indeed or follow the link to the company site.",
    ],
    search: {
      url: "https://www.indeed.com/jobs?q={role}&l={location}",
      urlNoLocation: "https://www.indeed.com/jobs?q={role}",
      homeUrl: "https://www.indeed.com/",
    },
    linkCheck: botBlocked(403),
  },
  {
    id: "foundit",
    name: "foundit (formerly Monster India)",
    domain: "foundit.in",
    categories: ["job_board"],
    experienceLevels: ALL_LEVELS,
    regions: ["india"],
    locations: ["India", "Gulf", "South-East Asia"],
    description: "The job portal that Monster India and Monster APAC/Middle East became in 2022.",
    howToApply: [
      "Register and upload your resume; complete skills and experience.",
      "Search by role and location and filter by experience and salary.",
      "Apply on foundit or on the company's site.",
    ],
    search: {
      url: "https://www.foundit.in/srp/results?query={role}&locations={location}",
      urlNoLocation: "https://www.foundit.in/srp/results?query={role}",
      homeUrl: "https://www.foundit.in/",
    },
    linkCheck: ok("Search URL returned 200; the home page answered 403 to the automated check."),
  },
  {
    id: "shine",
    name: "Shine.com",
    domain: "shine.com",
    categories: ["job_board"],
    experienceLevels: ALL_LEVELS,
    regions: ["india"],
    locations: ["India"],
    description: "An Indian job portal with listings across IT and non-IT roles.",
    howToApply: [
      "Register and upload your resume.",
      "Search by role and city.",
      "Apply from the listing; some jobs ask a few screening questions.",
    ],
    search: {
      url: "https://www.shine.com/job-search/{roleSlug}-jobs-in-{locationSlug}",
      urlNoLocation: "https://www.shine.com/job-search/{roleSlug}-jobs",
      homeUrl: "https://www.shine.com/",
    },
    linkCheck: ok(),
  },
  {
    id: "apna",
    name: "apna",
    domain: "apna.co",
    categories: ["job_board", "fresher"],
    experienceLevels: ["fresher", "experienced"],
    regions: ["india"],
    locations: ["India"],
    description: "An Indian jobs app and site, widely used for entry-level and frontline roles as well as office jobs.",
    howToApply: [
      "Sign up with your phone number and build a short profile.",
      "Search by role; set your city in the app or on the site.",
      "Apply, then expect HR to contact you by call or chat.",
    ],
    search: {
      url: "https://apna.co/jobs?search=true&text={role}",
      homeUrl: "https://apna.co/jobs",
    },
    linkCheck: ok("Location is chosen on the site; the link carries only the role."),
  },
  {
    id: "cutshort",
    name: "Cutshort",
    domain: "cutshort.io",
    categories: ["tech", "startup"],
    experienceLevels: ALL_LEVELS,
    regions: ["india", "remote"],
    locations: ["India", "Remote"],
    description: "A tech-focused hiring platform in India that matches your profile to roles, mostly at startups and product companies.",
    howToApply: [
      "Create a profile and list your skills and experience; import from LinkedIn if you like.",
      "Browse roles by skill and city.",
      "Apply with your Cutshort profile; you can message the recruiter on the platform.",
    ],
    search: {
      url: "https://cutshort.io/jobs/{roleSlug}-jobs-in-{locationSlug}",
      urlNoLocation: "https://cutshort.io/jobs/{roleSlug}-jobs",
      homeUrl: "https://cutshort.io/jobs",
    },
    linkCheck: ok(),
  },
  {
    id: "instahyre",
    name: "Instahyre",
    domain: "instahyre.com",
    categories: ["tech"],
    experienceLevels: ["experienced", "senior"],
    regions: ["india"],
    locations: ["India"],
    description: "An Indian hiring platform where you build one profile, see matched openings and can be invited to interview by companies.",
    howToApply: [
      "Sign up and complete your profile (skills, experience, notice period, expected salary).",
      "Review the opportunities Instahyre matches to you and apply to the ones you want.",
      "Respond to interview invitations from companies inside the platform.",
    ],
    // Instahyre has no public keyword-search URL: its job search sits behind sign-in.
    search: { url: "https://www.instahyre.com/", homeUrl: "https://www.instahyre.com/" },
    linkCheck: { ...botBlocked(403), note: "No public search URL (search needs sign-in), so the link opens the home page. The site answered 403 to the automated check." },
  },
  {
    id: "wellfound",
    name: "Wellfound (formerly AngelList Talent)",
    domain: "wellfound.com",
    categories: ["startup", "tech", "remote"],
    experienceLevels: ALL_LEVELS,
    regions: ["india", "global", "remote", "us"],
    locations: ["Worldwide", "India", "Remote"],
    description: "A job board for startup roles. Many listings show salary and equity ranges up front.",
    howToApply: [
      "Create one profile; it is shared with every startup you apply to.",
      "Browse by role and location, or filter for remote.",
      "Apply with a short note to the founder or hiring team explaining why that startup.",
    ],
    search: {
      url: "https://wellfound.com/role/l/{roleSlug}/{locationSlug}",
      urlNoLocation: "https://wellfound.com/role/{roleSlug}",
      homeUrl: "https://wellfound.com/jobs",
    },
    linkCheck: ok("Unknown role/location slugs redirect to the nearest role page rather than 404."),
  },
  {
    id: "hirist",
    name: "hirist",
    domain: "hirist.com",
    categories: ["tech"],
    experienceLevels: ALL_LEVELS,
    regions: ["india"],
    locations: ["India"],
    description: "An Indian job site only for tech roles (formerly at hirist.tech, which now redirects here).",
    howToApply: [
      "Register and upload your resume.",
      "Search by technology or role.",
      "Apply from the listing; recruiters may contact you through the site.",
    ],
    search: { url: "https://www.hirist.com/search/{roleSlug}", homeUrl: "https://www.hirist.com/" },
    linkCheck: ok("Location is chosen on the site; the link carries only the role."),
  },
  {
    id: "internshala",
    name: "Internshala",
    domain: "internshala.com",
    categories: ["internship", "fresher"],
    experienceLevels: ["student", "fresher"],
    regions: ["india", "remote"],
    locations: ["India", "Work from home"],
    description: "India's best-known internship platform, which also lists fresher jobs. Many internships are work from home.",
    howToApply: [
      "Sign up and fill in the Internshala resume (education, skills, projects).",
      "Search internships or fresher jobs by profile and city, or pick work from home.",
      "Answer the employer's questions in the application (why you, your availability).",
    ],
    search: { url: "https://internshala.com/jobs/keywords-{roleSlug}/", homeUrl: "https://internshala.com/" },
    linkCheck: ok("Location is chosen on the site; the link carries only the role."),
  },
  {
    id: "unstop",
    name: "Unstop (formerly Dare2Compete)",
    domain: "unstop.com",
    categories: ["internship", "fresher"],
    experienceLevels: ["student", "fresher"],
    regions: ["india"],
    locations: ["India"],
    description: "A platform for students and freshers with jobs, internships, hackathons and competitions, many run by companies as hiring challenges.",
    howToApply: [
      "Register with your college and graduation year.",
      "Search jobs or internships, or join a hiring challenge.",
      "Register for the opportunity and complete any assessment rounds before the deadline.",
    ],
    search: { url: "https://unstop.com/jobs?search={role}", homeUrl: "https://unstop.com/jobs" },
    linkCheck: ok("Returned 200, but this is a single-page app that answers 200 for any path, so the check is weak."),
  },
  {
    id: "glassdoor",
    name: "Glassdoor",
    domain: "glassdoor.co.in",
    categories: ["job_board"],
    experienceLevels: ALL_LEVELS,
    regions: ["india", "global"],
    locations: ["India", "Worldwide"],
    description: "Job listings alongside company reviews, interview experiences and salary reports shared by employees.",
    howToApply: [
      "Read the company's reviews and interview reports before you apply.",
      "Search by job title and location.",
      "Apply on Glassdoor or on the company site.",
    ],
    search: {
      url: "https://www.glassdoor.co.in/Job/jobs.htm?sc.keyword={role}&locKeyword={location}",
      urlNoLocation: "https://www.glassdoor.co.in/Job/jobs.htm?sc.keyword={role}",
      homeUrl: "https://www.glassdoor.co.in/",
    },
    linkCheck: botBlocked(403),
  },
  {
    id: "remotive",
    name: "Remotive",
    domain: "remotive.com",
    categories: ["remote", "tech"],
    experienceLevels: ["experienced", "senior"],
    regions: ["remote", "global"],
    locations: ["Remote (worldwide)"],
    description: "A curated board of remote jobs. Each listing says where the employer can hire from.",
    howToApply: [
      "Search by role.",
      "Check the listing's location or time-zone requirements before applying.",
      "Apply on the employer's own application page.",
    ],
    search: { url: "https://remotive.com/remote-jobs?query={role}", homeUrl: "https://remotive.com/remote-jobs" },
    linkCheck: ok(),
  },
  {
    id: "weworkremotely",
    name: "We Work Remotely",
    domain: "weworkremotely.com",
    categories: ["remote", "tech"],
    experienceLevels: ["experienced", "senior"],
    regions: ["remote", "global"],
    locations: ["Remote (worldwide)"],
    description: "A large remote-only job board. Listings link to the employer's own application.",
    howToApply: [
      "Search by role or browse a category.",
      "Check the region restrictions on each listing (for example “USA only”).",
      "Apply on the employer's site.",
    ],
    search: { url: "https://weworkremotely.com/remote-jobs/search?term={role}", homeUrl: "https://weworkremotely.com/" },
    linkCheck: botBlocked(403),
  },
  {
    id: "yc-work-at-a-startup",
    name: "Y Combinator: Work at a Startup",
    domain: "workatastartup.com",
    categories: ["startup", "tech"],
    experienceLevels: ALL_LEVELS,
    regions: ["global", "us", "remote", "india"],
    locations: ["Worldwide", "Remote"],
    description: "Y Combinator's job board for YC-funded startups. One profile lets you apply to many of them.",
    howToApply: [
      "Create a profile (skills, experience, what you're looking for).",
      "Search roles across YC companies.",
      "Apply; founders often reply directly.",
    ],
    search: { url: "https://www.workatastartup.com/jobs?query={role}", homeUrl: "https://www.workatastartup.com/" },
    linkCheck: ok(),
  },
  {
    id: "arbeitnow",
    name: "Arbeitnow",
    domain: "arbeitnow.com",
    categories: ["job_board", "tech"],
    experienceLevels: ALL_LEVELS,
    regions: ["europe", "remote"],
    locations: ["Germany", "Europe", "Remote"],
    description: "A job board focused on Germany and Europe, with filters for English-speaking jobs and visa sponsorship.",
    howToApply: [
      "Search by role and city.",
      "Use the visa sponsorship and English-only filters if you're applying from abroad.",
      "Apply on the employer's site.",
    ],
    search: {
      url: "https://www.arbeitnow.com/?search={role}&location={location}",
      urlNoLocation: "https://www.arbeitnow.com/?search={role}",
      homeUrl: "https://www.arbeitnow.com/",
    },
    linkCheck: ok(),
  },
  {
    id: "ncs",
    name: "National Career Service (NCS)",
    domain: "ncs.gov.in",
    categories: ["government", "job_board"],
    experienceLevels: ["student", ...ALL_LEVELS],
    regions: ["india"],
    locations: ["India"],
    description:
      "The Government of India's employment portal (Ministry of Labour & Employment): private and government jobs, job fairs and career counselling.",
    howToApply: [
      "Register as a jobseeker to get your NCS ID.",
      "Search jobs by keyword and location on the portal.",
      "Apply online, or register for job fairs listed on the site.",
    ],
    // The search form posts back to the server; deep links redirect to the home page.
    search: { url: "https://www.ncs.gov.in/", homeUrl: "https://www.ncs.gov.in/" },
    linkCheck: ok("No public search URL (search pages redirect to the home page), so the link opens the portal."),
  },
  {
    id: "upsc",
    name: "UPSC (Union Public Service Commission)",
    domain: "upsc.gov.in",
    categories: ["government"],
    experienceLevels: ["fresher", "experienced", "senior"],
    regions: ["india"],
    locations: ["India"],
    description:
      "Conducts the Civil Services, Engineering Services and other exams, and recruits directly to Group A and B central government posts.",
    howToApply: [
      "Read the advertisement or exam notice on upsc.gov.in for eligibility and dates.",
      "Complete One Time Registration (OTR), then apply online on the official UPSC application site linked from the notice.",
      "Apply only through upsc.gov.in links; UPSC does not use agents.",
    ],
    search: {
      url: "https://upsc.gov.in/recruitment/recruitment-advertisement",
      homeUrl: "https://upsc.gov.in/recruitment/recruitment-advertisement",
    },
    linkCheck: ok("Redirects to the current advertisements page (200)."),
  },
  {
    id: "ssc",
    name: "SSC (Staff Selection Commission)",
    domain: "ssc.gov.in",
    categories: ["government"],
    experienceLevels: ["fresher", "experienced"],
    regions: ["india"],
    locations: ["India"],
    description: "Recruits staff for central government ministries and departments through exams such as CGL, CHSL, MTS and GD Constable.",
    howToApply: [
      "Check the notice board on ssc.gov.in for open exams and eligibility.",
      "Complete One Time Registration on ssc.gov.in.",
      "Apply for the exam online before the closing date and pay the fee if applicable.",
    ],
    search: { url: "https://ssc.gov.in/home/notice-board", homeUrl: "https://ssc.gov.in/home/notice-board" },
    linkCheck: ok("Returned 200, but this is a single-page app that answers 200 for any path, so the check is weak."),
  },
  {
    id: "ibps",
    name: "IBPS (Institute of Banking Personnel Selection)",
    domain: "ibps.in",
    categories: ["government"],
    experienceLevels: ["fresher", "experienced"],
    regions: ["india"],
    locations: ["India"],
    description: "Runs the common recruitment exams (PO, Clerk, Specialist Officer, RRB) for public sector banks and regional rural banks.",
    howToApply: [
      "Watch the recruitment page on ibps.in for the yearly notifications.",
      "Register and apply online in the application window given in the notification.",
      "Download your call letter from ibps.in before the exam.",
    ],
    search: { url: "https://www.ibps.in/index.php/recruitment/", homeUrl: "https://www.ibps.in/index.php/recruitment/" },
    linkCheck: ok(),
  },
  {
    id: "rrb",
    name: "Railway Recruitment Boards (RRB)",
    domain: "rrbapply.gov.in",
    categories: ["government"],
    experienceLevels: ["fresher", "experienced"],
    regions: ["india"],
    locations: ["India"],
    description: "The common online application portal of the Railway Recruitment Boards for Indian Railways recruitment (CEN notifications).",
    howToApply: [
      "Read the Centralised Employment Notice (CEN) on your regional RRB's official site.",
      "Create an account on rrbapply.gov.in and apply during the open window.",
      "Use only official RRB sites; Indian Railways does not recruit through agents.",
    ],
    search: { url: "https://www.rrbapply.gov.in/", homeUrl: "https://www.rrbapply.gov.in/" },
    linkCheck: ok(),
  },
  {
    id: "usajobs",
    name: "USAJOBS",
    domain: "usajobs.gov",
    categories: ["government"],
    experienceLevels: ["student", ...ALL_LEVELS],
    regions: ["us"],
    locations: ["United States"],
    description: "The official job site of the US federal government. Most roles require US citizenship.",
    howToApply: [
      "Create a USAJOBS profile (sign-in through Login.gov).",
      "Search by keyword and location and check “Who may apply” on each listing.",
      "Build a federal-style resume in USAJOBS and apply before the closing date.",
    ],
    search: {
      url: "https://www.usajobs.gov/Search/Results?k={role}&l={location}",
      urlNoLocation: "https://www.usajobs.gov/Search/Results?k={role}",
      homeUrl: "https://www.usajobs.gov/",
    },
    linkCheck: ok(),
  },
];

/* ─── Company career pages (from the job sources the app already reads) ───────────── */

const BOARD_URL: Record<CompanyBoard["provider"], (token: string) => string> = {
  greenhouse: (t) => `https://job-boards.greenhouse.io/${t}`,
  lever: (t) => `https://jobs.lever.co/${t}`,
  ashby: (t) => `https://jobs.ashbyhq.com/${t}`,
};
const PROVIDER_LABEL: Record<CompanyBoard["provider"], string> = { greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby" };

/** Boards whose public page doesn't open at the provider URL (checked 2026-12-16). */
const CAREER_PAGE_OVERRIDES: Record<string, string> = {
  "ashby:posthog": "https://posthog.com/careers", // jobs.ashbyhq.com/posthog → 404; the API still works
};

/** One "Company career pages" entry per company board we read jobs from. */
export function companyCareerPlatforms(boards: CompanyBoard[]): ApplyPlatform[] {
  return boards.map((b) => {
    const url = CAREER_PAGE_OVERRIDES[`${b.provider}:${b.token}`] ?? BOARD_URL[b.provider](b.token);
    const domain = b.domain ?? new URL(url).hostname;
    return {
      id: `company-${b.provider}-${b.token}`.toLowerCase(),
      name: b.name,
      domain,
      categories: ["company"],
      experienceLevels: ALL_LEVELS,
      regions: b.india ? ["india", "global"] : ["global"],
      locations: b.india ? ["India", "Other locations on the board"] : ["See each listing"],
      description: `${b.name}${b.industry ? ` (${b.industry})` : ""} posts its openings on its own careers board, hosted on ${PROVIDER_LABEL[b.provider]}. Jobs from it also appear in Explore Jobs.`,
      howToApply: [
        "Open the careers board and find the role and location that fit you.",
        "Apply directly on the board: this goes straight to the company's recruiting team.",
        "Mention a referral in the application if someone at the company referred you.",
      ],
      search: { url, homeUrl: url },
      linkCheck: ok("Company boards have no keyword link; the link opens the full board."),
    };
  });
}

/* ─── Link building (pure) ─────────────────────────────────────────────────────── */

/** "React / Node.js Developer" → "react-node-js-developer". */
export function slugify(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const hasLocationToken = (t: string) => /\{location(Slug)?\}/.test(t);
const hasRoleToken = (t: string) => /\{role(Slug)?\}/.test(t);

function fill(template: string, role: string, location: string): string {
  return template
    .replaceAll("{roleSlug}", slugify(role))
    .replaceAll("{locationSlug}", slugify(location))
    .replaceAll("{role}", encodeURIComponent(role))
    .replaceAll("{location}", encodeURIComponent(location));
}

export type BuiltLink = {
  url: string;
  /** Which of the user's inputs the link actually carries. */
  usesRole: boolean;
  usesLocation: boolean;
};

/** Builds the search link for one platform. Empty role → the platform's home/search page. */
export function buildSearchLink(search: PlatformSearch, role: string, location: string): BuiltLink {
  const r = role.trim();
  const l = location.trim();
  if (!r || !slugify(r)) return { url: search.homeUrl, usesRole: false, usesLocation: false };
  if (l && slugify(l) && hasLocationToken(search.url)) {
    return { url: fill(search.url, r, l), usesRole: hasRoleToken(search.url), usesLocation: true };
  }
  const template = search.urlNoLocation ?? (hasLocationToken(search.url) ? null : search.url);
  if (!template) return { url: search.homeUrl, usesRole: false, usesLocation: false };
  return { url: fill(template, r, ""), usesRole: hasRoleToken(template), usesLocation: false };
}

export type PlatformFilters = {
  categories?: PlatformCategory[];
  experienceLevels?: ExperienceLevel[];
  regions?: PlatformRegion[];
};

/** A platform matches when it shares at least one value with each non-empty filter. */
export function filterPlatforms<T extends Pick<ApplyPlatform, "categories" | "experienceLevels" | "regions">>(
  platforms: T[],
  { categories, experienceLevels, regions }: PlatformFilters,
): T[] {
  const any = <V>(want: V[] | undefined, have: V[]) => !want?.length || want.some((w) => have.includes(w));
  return platforms.filter((p) => any(categories, p.categories) && any(experienceLevels, p.experienceLevels) && any(regions, p.regions));
}
