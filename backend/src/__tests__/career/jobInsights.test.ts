import { describe, expect, it } from "vitest";
import {
  ageInDays,
  annualSalary,
  applicationOutlook,
  fillerRatio,
  freshness,
  OUTLOOK_NOTE,
  percentile,
  salaryInsights,
  type JobLike,
} from "../../services/career/jobInsights.js";

const NOW = new Date("2026-12-16T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);
const LONG_JD =
  "You will build and maintain React and TypeScript features for our payments dashboard, write SQL queries against PostgreSQL, " +
  "review pull requests, pair with designers on accessible components, and own monitoring for the services you ship. " +
  "We use Node.js, Express, Docker and AWS. You should have two or more years of professional experience shipping web applications.";

const job = (over: Partial<JobLike> = {}): JobLike => ({
  title: "Frontend Engineer",
  company: "Acme",
  description: LONG_JD,
  postedAt: daysAgo(2),
  salaryMin: 800_000,
  salaryMax: 1_200_000,
  ...over,
});

describe("ageInDays", () => {
  it("handles Date, ISO strings, invalid strings, null and future dates", () => {
    expect(ageInDays(daysAgo(5), NOW)).toBe(5);
    expect(ageInDays(daysAgo(5).toISOString(), NOW)).toBe(5);
    expect(ageInDays("2026-12-01", NOW)).toBe(15);
    expect(ageInDays("not a date", NOW)).toBeNull();
    expect(ageInDays("", NOW)).toBeNull();
    expect(ageInDays(null, NOW)).toBeNull();
    expect(ageInDays(undefined, NOW)).toBeNull();
    expect(ageInDays(new Date("2027-01-10"), NOW)).toBe(0);
  });
});

describe("freshness", () => {
  it("labels a well-described, salaried, new posting as Fresh with low caution", () => {
    const f = freshness(job(), NOW);
    expect(f).toMatchObject({ label: "Fresh", ageDays: 2, caution: "low", warnings: [] });
    expect(f.reasons).toContain("Posted 2 days ago");
    expect(f.reasons).toContain("Salary listed");
    expect(f.summary).toBe("Posted 2 days ago");
  });

  it("uses Recent up to 30 days and Older posting after that", () => {
    expect(freshness(job({ postedAt: daysAgo(10) }), NOW).label).toBe("Recent");
    expect(freshness(job({ postedAt: daysAgo(30) }), NOW).label).toBe("Recent");
    const older = freshness(job({ postedAt: daysAgo(45) }), NOW);
    expect(older).toMatchObject({ label: "Older posting", caution: "medium" });
    expect(older.warnings).toEqual(["Posted 45 days ago"]);
  });

  it("explains combined warnings with evidence in the summary", () => {
    const f = freshness(job({ postedAt: daysAgo(45), salaryMin: null, salaryMax: null }), NOW);
    expect(f.summary).toBe("Posted 45 days ago; No salary listed");
    expect(f.caution).toBe("medium");
  });

  it("asks to check before applying when several things are missing", () => {
    const f = freshness(job({ postedAt: daysAgo(90), salaryMin: null, salaryMax: null, repostCount: 3 }), NOW);
    expect(f.label).toBe("Check before applying");
    expect(f.caution).toBe("high");
    expect(f.warnings).toEqual(["Posted 90 days ago", "Reposted 3 times", "No salary listed"]);
  });

  it("handles a missing date", () => {
    const f = freshness(job({ postedAt: null }), NOW);
    expect(f.ageDays).toBeNull();
    expect(f.label).toBe("Check before applying");
    expect(f.warnings).toContain("No posting date listed");
  });

  it("treats a future date as today and says so", () => {
    const f = freshness(job({ postedAt: "2027-02-01T00:00:00Z" }), NOW);
    expect(f.ageDays).toBe(0);
    expect(f.label).toBe("Fresh");
    expect(f.reasons[0]).toMatch(/in the future/);
  });

  it("accepts string dates", () => {
    expect(freshness(job({ postedAt: daysAgo(7).toISOString() }), NOW).ageDays).toBe(7);
  });

  it("flags short, missing and generic descriptions", () => {
    expect(freshness(job({ description: "Hiring devs. Apply now." }), NOW).warnings).toEqual(["Short job description (23 characters)"]);
    expect(freshness(job({ description: undefined }), NOW).warnings).toEqual(["No job description available"]);
    const generic =
      "We are a fast-paced, dynamic team looking for a rockstar ninja developer who is passionate and a self-starter. " +
      "Work hard play hard! Competitive salary, immediate joiner preferred, urgent hiring for multiple openings. " +
      "You will join a world-class family of go-getters and think outside the box every single day with us.";
    const f = freshness(job({ description: generic }), NOW);
    expect(f.warnings[0]).toMatch(/^Description relies on generic phrases/);
  });

  it("mentions a single repost without counting it against the posting", () => {
    const f = freshness(job({ repostCount: 1 }), NOW);
    expect(f.reasons).toContain("Reposted once");
    expect(f.caution).toBe("low");
  });

  it("never uses misleading wording", () => {
    const f = freshness(job({ postedAt: null, description: "", salaryMin: null, repostCount: 5 }), NOW);
    expect(JSON.stringify(f)).not.toMatch(/fake|scam|ghost/i);
  });
});

describe("fillerRatio", () => {
  it("is zero for empty or concrete text", () => {
    expect(fillerRatio("")).toEqual({ ratio: 0, hits: [] });
    expect(fillerRatio(LONG_JD).hits).toEqual([]);
  });
});

describe("applicationOutlook", () => {
  it("combines match and freshness when there's no reply history", () => {
    const o = applicationOutlook({ matchScore: 80, job: job(), now: NOW });
    // 80 * 0.765 + 100 * 0.235 = 84.7
    expect(o.score).toBe(85);
    expect(o.label).toBe("Strong fit");
    expect(o.factors.map((f) => f.weight)).toEqual([0.765, 0.235]);
    expect(o.reasons).toEqual(["Profile match 80/100 against the stated requirements", "Posted 2 days ago"]);
    expect(o.note).toBe(OUTLOOK_NOTE);
  });

  it("states skill evidence and own reply rate", () => {
    const o = applicationOutlook({
      matchScore: 60,
      matchedSkills: 8,
      requiredSkills: 11,
      job: job({ postedAt: daysAgo(20) }),
      platformStats: { platform: "LinkedIn", applied: 10, replied: 2 },
      now: NOW,
    });
    expect(o.reasons).toEqual(["Matches 8 of 11 listed skills (profile match 60/100)", "Posted 20 days ago", "Your reply rate on LinkedIn: 2 of 10"]);
    // 60*0.65 + 65*0.2 + 50*0.15 = 59.5
    expect(o.score).toBe(60);
    expect(o.label).toBe("Worth a try");
  });

  it("ignores reply rate with too few applications, and says why", () => {
    const o = applicationOutlook({ matchScore: 30, job: job({ postedAt: null }), platformStats: { platform: "Naukri", applied: 1, replied: 1 }, now: NOW });
    expect(o.factors).toHaveLength(2);
    expect(o.reasons).toContain("Only 1 application on Naukri so far, so your reply rate isn't used yet");
    expect(o.reasons).toContain("No posting date listed");
    expect(o.label).toBe("Long shot");
  });

  it("reports applicant count as a neutral fact without changing the score", () => {
    const base = applicationOutlook({ matchScore: 70, job: job(), now: NOW });
    const withCount = applicationOutlook({ matchScore: 70, job: job({ applicantCount: 250, source: "LinkedIn" }), now: NOW });
    expect(withCount.score).toBe(base.score);
    expect(withCount.reasons).toContain("LinkedIn lists 250 applicants");
  });

  it("clamps bad input", () => {
    expect(applicationOutlook({ matchScore: 140, job: job(), now: NOW }).score).toBe(100);
    expect(applicationOutlook({ matchScore: Number.NaN, job: job({ postedAt: daysAgo(400) }), now: NOW }).score).toBe(5);
    const capped = applicationOutlook({ matchScore: 50, job: job(), platformStats: { platform: "X", applied: 4, replied: 9 }, now: NOW });
    expect(capped.reasons).toContain("Your reply rate on X: 4 of 4");
  });

  it("never frames the estimate as a prediction", () => {
    const o = applicationOutlook({ matchScore: 90, job: job({ applicantCount: 3 }), platformStats: { platform: "Y", applied: 5, replied: 0 }, now: NOW });
    const text = JSON.stringify({ ...o, note: "" });
    expect(text).not.toMatch(/chance|probab|likely|shortlist/i);
  });
});

describe("salary helpers", () => {
  it("annualises ranges and single values", () => {
    expect(annualSalary(job({ salaryMin: 100, salaryMax: 200 }))).toBe(150);
    expect(annualSalary(job({ salaryMin: 50_000, salaryMax: null, salaryPeriod: "month" }))).toBe(600_000);
    expect(annualSalary(job({ salaryMin: null, salaryMax: 40, salaryPeriod: "hour" }))).toBe(83_200);
    expect(annualSalary(job({ salaryMin: null, salaryMax: null }))).toBeNull();
    expect(annualSalary(job({ salaryMin: 0, salaryMax: -5 }))).toBeNull();
  });

  it("computes interpolated percentiles", () => {
    expect(percentile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(percentile([10], 0.75)).toBe(10);
    expect(percentile([], 0.5)).toBeNaN();
  });
});

describe("salaryInsights", () => {
  const withSalary = (min: number | null, max: number | null = min, salaryPeriod?: JobLike["salaryPeriod"]) =>
    job({ salaryMin: min, salaryMax: max, salaryPeriod });

  it("returns null for zero jobs or fewer than 3 data points", () => {
    expect(salaryInsights([])).toBeNull();
    expect(salaryInsights([withSalary(1), withSalary(2), withSalary(null)])).toBeNull();
  });

  it("summarises 3+ salaries, mixing periods", () => {
    const s = salaryInsights([withSalary(600_000), withSalary(50_000, 50_000, "month"), withSalary(1_000_000, 1_400_000)]);
    expect(s).toEqual({ count: 3, p25: 600_000, median: 600_000, p75: 900_000, min: 600_000, max: 1_200_000 });
  });

  it("drops outliers with the IQR rule", () => {
    const s = salaryInsights([
      withSalary(800_000),
      withSalary(900_000),
      withSalary(1_000_000),
      withSalary(1_100_000),
      withSalary(1_200_000),
      withSalary(50_000_000), // typo / wrong currency
      withSalary(1), // placeholder
    ]);
    expect(s).toMatchObject({ count: 5, min: 800_000, max: 1_200_000, median: 1_000_000 });
  });

  it("returns null if outlier removal leaves fewer than 3 values", () => {
    expect(salaryInsights([withSalary(null), withSalary(null), withSalary(5), withSalary(10)])).toBeNull();
  });
});
