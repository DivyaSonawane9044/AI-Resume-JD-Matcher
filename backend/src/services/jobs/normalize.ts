import { createHash } from "node:crypto";
import { findTerms } from "../keywords.service.js";
import type { EmploymentType, JobCategory, Salary, SalaryPeriod, WorkMode } from "./types.js";

/**
 * Deterministic helpers that turn source fields into normalised ones.
 * The rule everywhere: infer only from what the listing states; otherwise return null / "unknown".
 */

export function logoUrlFor(domain: string | null | undefined): string | null {
  return domain ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128` : null;
}

export function toDate(v: unknown): Date | null {
  if (v === null || v === undefined || v === "") return null;
  const d = typeof v === "number" ? new Date(v < 1e12 ? v * 1000 : v) : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
}

/* ───────────────────────────── Location ───────────────────────────── */

const COUNTRY_ALIASES: Record<string, string[]> = {
  "United States": ["us", "usa", "u.s.", "u.s.a.", "united states", "united states of america", "america"],
  "United Kingdom": ["gb", "uk", "u.k.", "united kingdom", "great britain", "england", "scotland", "wales"],
  India: ["in", "ind", "india"],
  Canada: ["ca", "can", "canada"],
  Germany: ["de", "deu", "germany", "deutschland"],
  France: ["fr", "france"],
  Netherlands: ["nl", "netherlands", "the netherlands", "holland"],
  Ireland: ["ie", "ireland"],
  Spain: ["es", "spain"],
  Portugal: ["pt", "portugal"],
  Italy: ["it", "italy"],
  Switzerland: ["ch", "switzerland"],
  Austria: ["at", "austria"],
  Belgium: ["be", "belgium"],
  Poland: ["pl", "poland"],
  Sweden: ["se", "sweden"],
  Denmark: ["dk", "denmark"],
  Norway: ["no", "norway"],
  Finland: ["fi", "finland"],
  "Czech Republic": ["cz", "czechia", "czech republic"],
  Romania: ["ro", "romania"],
  Estonia: ["ee", "estonia"],
  Lithuania: ["lt", "lithuania"],
  Greece: ["gr", "greece"],
  Israel: ["il", "israel"],
  "United Arab Emirates": ["ae", "uae", "united arab emirates"],
  Singapore: ["sg", "singapore"],
  Japan: ["jp", "japan"],
  "South Korea": ["kr", "korea", "south korea", "republic of korea"],
  China: ["cn", "china"],
  "Hong Kong": ["hk", "hong kong"],
  Taiwan: ["tw", "taiwan"],
  Australia: ["au", "australia"],
  "New Zealand": ["nz", "new zealand"],
  Brazil: ["br", "brazil", "brasil"],
  Mexico: ["mx", "mexico"],
  Argentina: ["ar", "argentina"],
  Colombia: ["co", "colombia"],
  Chile: ["cl", "chile"],
  Philippines: ["ph", "philippines"],
  Indonesia: ["id", "indonesia"],
  Malaysia: ["my", "malaysia"],
  Vietnam: ["vn", "vietnam"],
  Thailand: ["th", "thailand"],
  "South Africa": ["za", "south africa"],
  Nigeria: ["ng", "nigeria"],
  Kenya: ["ke", "kenya"],
  Egypt: ["eg", "egypt"],
  Turkey: ["tr", "turkey", "türkiye"],
  Ukraine: ["ua", "ukraine"],
  Serbia: ["rs", "serbia"],
  Hungary: ["hu", "hungary"],
  Luxembourg: ["lu", "luxembourg"],
};

const COUNTRY_BY_ALIAS = new Map<string, string>();
for (const [name, aliases] of Object.entries(COUNTRY_ALIASES)) for (const a of aliases) COUNTRY_BY_ALIAS.set(a, name);

/** Two-letter aliases are only trusted when they come from a structured field, never from free text. */
export function normalizeCountry(v: string | null | undefined, { allowCodes = true } = {}): string | null {
  if (!v) return null;
  const key = v.trim().toLowerCase().replace(/\s+/g, " ");
  if (!allowCodes && key.length <= 3 && key !== "usa" && key !== "uae") return null;
  return COUNTRY_BY_ALIAS.get(key) ?? null;
}

const US_STATES = new Set(
  ("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC").split(" "),
);
const US_STATE_NAMES = new Set(
  ["california", "new york", "texas", "washington", "massachusetts", "illinois", "colorado", "florida", "georgia", "virginia", "oregon", "north carolina", "pennsylvania", "new jersey", "utah", "arizona", "michigan", "minnesota", "ohio", "district of columbia"],
);
const REGION_COUNTRY: Record<string, string> = {
  karnataka: "India", maharashtra: "India", telangana: "India", "tamil nadu": "India", haryana: "India", "uttar pradesh": "India",
  delhi: "India", "west bengal": "India", gujarat: "India", kerala: "India", "andhra pradesh": "India", rajasthan: "India",
  ontario: "Canada", "british columbia": "Canada", quebec: "Canada", alberta: "Canada", on: "Canada", bc: "Canada", qc: "Canada",
  "new south wales": "Australia", victoria: "Australia", nsw: "Australia", vic: "Australia",
  bavaria: "Germany", bayern: "Germany", berlin: "Germany", hessen: "Germany",
};
/** Well-known cities that unambiguously name one country. */
const CITY_COUNTRY: Record<string, string> = {
  bengaluru: "India", bangalore: "India", mumbai: "India", pune: "India", hyderabad: "India", chennai: "India", "new delhi": "India",
  noida: "India", gurgaon: "India", gurugram: "India", kolkata: "India", ahmedabad: "India", jaipur: "India", kochi: "India",
  "san francisco": "United States", "new york": "United States", "new york city": "United States", seattle: "United States",
  austin: "United States", chicago: "United States", boston: "United States", "los angeles": "United States", denver: "United States",
  atlanta: "United States", "palo alto": "United States", "mountain view": "United States", "san jose": "United States", miami: "United States",
  "washington, d.c.": "United States", toronto: "Canada", vancouver: "Canada", montreal: "Canada", ottawa: "Canada",
  london: "United Kingdom", manchester: "United Kingdom", edinburgh: "United Kingdom", dublin: "Ireland",
  berlin: "Germany", munich: "Germany", münchen: "Germany", hamburg: "Germany", frankfurt: "Germany", cologne: "Germany", köln: "Germany",
  stuttgart: "Germany", düsseldorf: "Germany", paris: "France", lyon: "France", amsterdam: "Netherlands", rotterdam: "Netherlands",
  zurich: "Switzerland", zürich: "Switzerland", geneva: "Switzerland", lausanne: "Switzerland", vienna: "Austria", wien: "Austria",
  madrid: "Spain", barcelona: "Spain", lisbon: "Portugal", milan: "Italy", warsaw: "Poland", stockholm: "Sweden", copenhagen: "Denmark",
  singapore: "Singapore", tokyo: "Japan", seoul: "South Korea", sydney: "Australia", melbourne: "Australia", "tel aviv": "Israel",
  dubai: "United Arab Emirates", "são paulo": "Brazil", "sao paulo": "Brazil", "mexico city": "Mexico",
};

/**
 * Splits a free-text location such as "Bengaluru, Karnataka, India" or "San Francisco, CA".
 * Ambiguous strings ("New York or San Francisco", "Remote") give nulls rather than a guess.
 */
export function parseLocation(raw: string | null | undefined): { city: string | null; country: string | null } {
  const loc = (raw ?? "").replace(/\((?:hq|headquarters|office)\)/gi, "").trim();
  if (!loc || /\s(?:or|and)\s|\/|;|\||multiple|various/i.test(loc)) {
    // Several places: only a shared country is safe to keep (e.g. "Berlin or Munich" → none, too clever by half).
    return { city: null, country: null };
  }
  const parts = loc
    .split(",")
    .map((p) => p.replace(/\b(remote|hybrid|on-?site)\b/gi, "").replace(/[()\-–]+$/g, "").replace(/^[()\-–\s]+/g, "").trim())
    .filter(Boolean);
  if (!parts.length) return { city: null, country: null };

  const last = parts[parts.length - 1]!;
  // "San Francisco, CA" is California, not Canada: US state codes win over country codes.
  let country = parts.length > 1 && (US_STATES.has(last) || US_STATE_NAMES.has(last.toLowerCase())) ? "United States" : null;
  country ??= normalizeCountry(last, { allowCodes: parts.length > 1 });
  if (!country && parts.length > 1) country = REGION_COUNTRY[last.toLowerCase()] ?? null;
  const first = parts[0]!;
  const firstIsCountry = parts.length === 1 && normalizeCountry(first, { allowCodes: false }) !== null;
  const city = firstIsCountry ? null : first.length <= 60 ? first : null;
  if (!country && city) country = CITY_COUNTRY[city.toLowerCase()] ?? null;
  if (!country && firstIsCountry) country = normalizeCountry(first, { allowCodes: false });
  return { city, country };
}

/* ───────────────────────────── Work mode ───────────────────────────── */

/** From a structured field such as Lever's "hybrid" or Ashby's "OnSite". Anything else is "unknown". */
export function workModeFromField(v: string | null | undefined): WorkMode | null {
  const s = (v ?? "").toLowerCase().replace(/[\s_-]/g, "");
  if (s === "remote") return "remote";
  if (s === "hybrid") return "hybrid";
  if (s === "onsite" || s === "inoffice" || s === "office") return "onsite";
  return null;
}

/**
 * From a location string only. "Remote" alone (or "Remote - India") → remote; "Hybrid" → hybrid.
 * A choice such as "Berlin or Remote" is not a single mode, so it stays unknown.
 */
export function workModeFromLocation(loc: string | null | undefined): WorkMode {
  const s = (loc ?? "").toLowerCase();
  if (/\bhybrid\b/.test(s)) return "hybrid";
  if (/\bremote\b/.test(s)) return /\s(or|and)\s|\//.test(s) ? "unknown" : "remote";
  return "unknown";
}

/* ───────────────────────────── Employment type ───────────────────────────── */

export function employmentTypeFrom(...values: (string | null | undefined)[]): EmploymentType {
  const s = values.filter(Boolean).join(" ").toLowerCase();
  if (!s) return "unknown";
  if (/\bintern(ship)?\b|praktikum|werkstudent|working student|apprentice/.test(s)) return "internship";
  if (/part[\s_-]?time|teilzeit/.test(s)) return "part_time";
  if (/contract|freelanc|contractor|selbstst/.test(s)) return "contract";
  if (/temporary|\btemp\b|fixed[\s-]term|befristet(?!.*unbefristet)/.test(s) && !/unbefristet|permanent/.test(s)) return "temporary";
  if (/full[\s_-]?time|fulltime|permanent|unbefristet|vollzeit/.test(s)) return "full_time";
  return "unknown";
}

/** Titles that say what they are ("Software Engineering Intern", "Contract …"). */
export function employmentTypeFromTitle(title: string): EmploymentType {
  if (/\bintern(ship)?\b|\bco-?op\b|\bapprentice/i.test(title)) return "internship";
  if (/\bcontract(or)?\b/i.test(title)) return "contract";
  if (/\bpart[\s-]?time\b/i.test(title)) return "part_time";
  return "unknown";
}

/* ───────────────────────────── Category ───────────────────────────── */

/** Category from the title alone, most specific first. */
export function inferCategory(title: string): JobCategory {
  const t = title.toLowerCase();
  if (/\b(qa|quality assurance|quality engineer|sdet|test(ing)? (automation )?engineer|automation test|software tester|tester)\b/.test(t)) return "QA";
  if (/\b(ui|ux|ui\/ux|product designer|user experience|interaction designer|visual designer|web designer|design engineer)\b/.test(t)) return "UI/UX";
  if (/\b(data|business|bi|product|reporting|marketing|financial) analyst\b|\banalytics engineer\b|\bdata analytics\b/.test(t)) return "Data Analyst";
  if (/full[\s-]?stack/.test(t)) return "Full Stack";
  if (/\bjava\b(?!\s*script)/.test(t)) return "Java";
  if (/front[\s-]?end|\breact(\.js)?\b|\bangular\b|\bvue(\.js)?\b|\bweb (developer|engineer)\b/.test(t)) return "Frontend";
  if (/back[\s-]?end|\bnode(\.js)?\b|\bgolang\b|\bdjango\b|\bapi (developer|engineer)\b/.test(t)) return "Backend";
  if (
    /\b(software|developer|programmer|javascript|typescript|python|golang|rust|ruby|kotlin|scala|sde|swe|devops|sre|site reliability|mobile engineer|android|ios|machine learning|ml engineer|ai engineer|data engineer|platform engineer|infrastructure engineer|security engineer|cloud engineer|systems engineer|embedded|firmware|compiler|engineering manager|tech lead)\b/.test(
      t,
    )
  )
    return "Software";
  return "Other";
}

/* ───────────────────────────── Experience ───────────────────────────── */

const YEARS = String.raw`(?:years?|yrs?)`;
const NUM = String.raw`(\d{1,2})`;

/**
 * Years of experience, only when the text states them next to "experience":
 * "3+ years of experience", "2-5 years' experience", "minimum 4 years of relevant experience",
 * "0-1 years experience". Returns null when nothing is stated.
 */
export function parseExperience(text: string): { min: number; max: number | null } | null {
  const s = text.replace(/–|—/g, "-").slice(0, 30_000);
  const patterns: { re: RegExp; read: (m: RegExpExecArray) => { min: number; max: number | null } }[] = [
    { re: new RegExp(`\\b${NUM}\\s*(?:-|to)\\s*${NUM}\\s*\\+?\\s*${YEARS}`, "gi"), read: (m) => ({ min: +m[1]!, max: +m[2]! }) },
    { re: new RegExp(`\\b${NUM}\\s*(?:\\+|plus)\\s*${YEARS}`, "gi"), read: (m) => ({ min: +m[1]!, max: null }) },
    { re: new RegExp(`(?:minimum|min\\.?|at least|over|more than)\\s*(?:of\\s*)?${NUM}\\s*${YEARS}`, "gi"), read: (m) => ({ min: +m[1]!, max: null }) },
    { re: new RegExp(`\\b${NUM}\\s*${YEARS}(?:'|’)?\\s*(?:of\\s+)?(?:[a-z/+-]+\\s+){0,4}experience`, "gi"), read: (m) => ({ min: +m[1]!, max: null }) },
  ];
  let best: { index: number; value: { min: number; max: number | null } } | null = null;
  for (const { re, read } of patterns) {
    for (let m = re.exec(s); m; m = re.exec(s)) {
      const after = s.slice(m.index, m.index + m[0].length + 70).toLowerCase();
      if (!/experien/.test(after)) continue;
      const value = read(m);
      if (value.min > 25 || (value.max !== null && (value.max > 30 || value.max < value.min))) continue;
      if (!best || m.index < best.index) best = { index: m.index, value };
      break;
    }
  }
  if (best) return best.value;
  if (/\b(no (prior )?experience (is )?required|freshers? (are )?welcome|for freshers)\b/i.test(s)) return { min: 0, max: 1 };
  return null;
}

/* ───────────────────────────── Salary ───────────────────────────── */

export const NO_SALARY: Salary = { min: null, max: null, currency: null, period: null, disclosed: false };

const CURRENCY_SYMBOL: [RegExp, string][] = [
  [/₹|\binr\b|\brs\.?\b/i, "INR"],
  [/€|\beur\b/i, "EUR"],
  [/£|\bgbp\b/i, "GBP"],
  [/\bcad\b|ca\$/i, "CAD"],
  [/\baud\b|a\$/i, "AUD"],
  [/\bsgd\b|s\$/i, "SGD"],
  [/\$|\busd\b/i, "USD"],
];

export function periodFrom(v: string | null | undefined): SalaryPeriod | null {
  const s = (v ?? "").toLowerCase();
  if (/hour|\/hr|\bhr\b|hourly/.test(s)) return "hour";
  if (/day|daily/.test(s)) return "day";
  if (/week/.test(s)) return "week";
  if (/month|\/mo\b|monthly/.test(s)) return "month";
  if (/year|annual|annum|\/yr|yearly|salary/.test(s)) return "year";
  return null;
}

/**
 * Parses free-text salaries such as "$170k - $200k", "$35,3k- $52k", "$14 - $20/hour",
 * "$3.5k–$5k/month", "€60,000 – €75,000". Returns null when there is no clear figure.
 */
export function parseSalaryText(raw: string | null | undefined): Salary | null {
  const text = (raw ?? "").trim();
  if (!text || text.length > 120) return null;
  const currency = CURRENCY_SYMBOL.find(([re]) => re.test(text))?.[1] ?? null;
  if (!currency) return null;

  const nums: number[] = [];
  const re = /(\d+(?:[.,]\d+)*)\s*([kKmM])?/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    let n = m[1]!;
    const suffix = m[2]?.toLowerCase();
    // "35,3k" is a decimal comma; "120,000" is a thousands separator.
    if (suffix && /^\d+,\d{1,2}$/.test(n)) n = n.replace(",", ".");
    else n = n.replace(/,(?=\d{3}\b)/g, "").replace(/,/g, ".");
    let v = Number(n);
    if (!Number.isFinite(v)) continue;
    if (suffix === "k") v *= 1_000;
    if (suffix === "m") v *= 1_000_000;
    nums.push(Math.round(v));
  }
  const values = nums.filter((n) => n > 0);
  if (!values.length || values.length > 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const period = periodFrom(text) ?? (max >= 10_000 ? "year" : null);
  if (!period) return null;
  return { min, max, currency, period, disclosed: true };
}

/** Builds a Salary from structured fields; 0/missing figures mean "not disclosed". */
export function salaryFrom(min: unknown, max: unknown, currency: unknown, period: SalaryPeriod | null): Salary {
  const lo = typeof min === "number" && min > 0 ? Math.round(min) : null;
  const hi = typeof max === "number" && max > 0 ? Math.round(max) : null;
  const cur = typeof currency === "string" && /^[A-Za-z]{3}$/.test(currency) ? currency.toUpperCase() : null;
  if ((lo === null && hi === null) || !cur || !period) return NO_SALARY;
  return { min: lo ?? hi, max: hi ?? lo, currency: cur, period, disclosed: true };
}

const PER_YEAR: Record<SalaryPeriod, number> = { year: 1, month: 12, week: 52, day: 260, hour: 2080 };

/** Annual equivalent in the listing's own currency (no currency conversion, ever). */
export function annualize(amount: number | null, period: SalaryPeriod | null): number | null {
  if (amount === null || !period) return null;
  return Math.round(amount * PER_YEAR[period]);
}

/* ───────────────────────────── Skills, keys, completeness ───────────────────────────── */

export function extractSkills(title: string, description: string): string[] {
  return findTerms(`${title}\n${description}`).slice(0, 25);
}

const norm = (s: string | null | undefined) =>
  (s ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\b(inc|llc|ltd|gmbh|pvt|private|limited|corp|corporation)\b\.?/g, "")
    .replace(/\((?:m\/w\/d|w\/m\/d|f\/m\/d|m\/f\/d|d\/w\/m|all genders)\)/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Same company + title + location = the same opening, wherever it was posted. */
export function dedupeKey(company: string, title: string, location: string): string {
  return createHash("sha1").update(`${norm(company)}|${norm(title)}|${norm(location)}`).digest("hex");
}

/** How much a listing tells the candidate. The most complete copy of a duplicate is kept visible. */
export function completeness(j: {
  description: string;
  salary: Salary;
  experienceMin: number | null;
  postedAt: Date | null;
  skills: string[];
  city: string | null;
  country: string | null;
  workMode: WorkMode;
  employmentType: EmploymentType;
}): number {
  let score = 0;
  if (j.description.length > 300) score += 3;
  if (j.description.length > 1500) score += 1;
  if (j.salary.disclosed) score += 3;
  if (j.experienceMin !== null) score += 2;
  if (j.postedAt) score += 1;
  if (j.skills.length) score += 1;
  if (j.city) score += 1;
  if (j.country) score += 1;
  if (j.workMode !== "unknown") score += 1;
  if (j.employmentType !== "unknown") score += 1;
  return score;
}
