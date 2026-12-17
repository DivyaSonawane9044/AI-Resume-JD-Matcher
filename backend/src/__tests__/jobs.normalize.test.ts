import { describe, expect, it } from "vitest";
import {
  annualize,
  dedupeKey,
  employmentTypeFrom,
  inferCategory,
  parseExperience,
  parseLocation,
  parseSalaryText,
  salaryFrom,
  workModeFromField,
  workModeFromLocation,
} from "../services/jobs/normalize.js";
import { htmlToText } from "../services/jobs/text.js";
import { parseBoardsOverride } from "../data/jobSources.js";

describe("htmlToText", () => {
  it("strips tags, scripts, styles and event handlers, keeping readable structure", () => {
    const html = `<h2>About</h2><p>Build <b>APIs</b> &amp; tools.</p><script>alert(1)</script><style>p{}</style>
      <ul><li>Node.js</li><li>React</li></ul><img src=x onerror="alert(2)"><a href="javascript:alert(3)">link</a>`;
    const text = htmlToText(html);
    expect(text).not.toMatch(/<|>|alert|onerror|javascript:/);
    expect(text).toContain("Build APIs & tools.");
    expect(text).toContain("• Node.js\n• React");
  });

  it("unescapes Greenhouse's entity-escaped HTML before stripping it", () => {
    expect(htmlToText("&lt;p&gt;Hello &amp;amp; welcome&lt;/p&gt;&lt;script&gt;x()&lt;/script&gt;")).toBe("Hello & welcome");
  });

  it("caps the length", () => {
    expect(htmlToText("a".repeat(50), 10)).toBe("aaaaaaaaaa…");
  });
});

describe("parseExperience: only when the listing states it", () => {
  it.each([
    ["We need 3+ years of experience with React.", { min: 3, max: null }],
    ["2-5 years' experience building APIs", { min: 2, max: 5 }],
    ["2 – 4 yrs of relevant experience", { min: 2, max: 4 }],
    ["A minimum of 4 years of professional experience", { min: 4, max: null }],
    ["5 years of hands-on backend experience", { min: 5, max: null }],
    ["0-1 years experience. Freshers welcome!", { min: 0, max: 1 }],
  ])("%s", (text, expected) => {
    expect(parseExperience(text)).toEqual(expected);
  });

  it.each([
    "Join a team with 10+ years in business.",
    "Founded 2014-2016, we've grown for 12 years.",
    "Experience with TypeScript is a plus.",
    "",
  ])("returns null for %j", (text) => {
    expect(parseExperience(text)).toBeNull();
  });
});

describe("parseSalaryText (Remotive)", () => {
  it.each([
    ["$170k - $200k", { min: 170000, max: 200000, currency: "USD", period: "year" }],
    ["$35,3k- $52k", { min: 35300, max: 52000, currency: "USD", period: "year" }],
    ["$14 - $20/hour", { min: 14, max: 20, currency: "USD", period: "hour" }],
    ["$3.5k–$5k/month", { min: 3500, max: 5000, currency: "USD", period: "month" }],
    ["€60,000 – €75,000", { min: 60000, max: 75000, currency: "EUR", period: "year" }],
    ["₹12L - ₹18L", null],
  ])("%s", (raw, expected) => {
    const s = parseSalaryText(raw);
    if (expected === null) expect(s?.disclosed ?? false).toBe(false);
    else expect(s).toEqual({ ...expected, disclosed: true });
  });

  it("returns null when there is no figure or currency", () => {
    expect(parseSalaryText("")).toBeNull();
    expect(parseSalaryText("Competitive")).toBeNull();
    expect(parseSalaryText("50-60")).toBeNull();
  });

  it("structured salaries of 0 are not disclosed (Lever sends min 0, max 0)", () => {
    expect(salaryFrom(0, 0, "INR", "year").disclosed).toBe(false);
    expect(salaryFrom(5000, 5000, "INR", "month")).toEqual({ min: 5000, max: 5000, currency: "INR", period: "month", disclosed: true });
    expect(annualize(5000, "month")).toBe(60000);
  });
});

describe("parseLocation", () => {
  it.each([
    ["Bengaluru, Karnataka, India", "Bengaluru", "India"],
    ["Noida, Uttar Pradesh", "Noida", "India"],
    ["San Francisco, CA", "San Francisco", "United States"],
    ["London, United Kingdom", "London", "United Kingdom"],
    ["Toronto, ON", "Toronto", "Canada"],
    ["New York, NY (HQ)", "New York", "United States"],
    ["Berlin", "Berlin", "Germany"],
    ["India", null, "India"],
  ])("%s", (raw, city, country) => {
    expect(parseLocation(raw)).toEqual({ city, country });
  });

  it("gives nulls for ambiguous multi-location strings", () => {
    expect(parseLocation("New York or San Francisco")).toEqual({ city: null, country: null });
    expect(parseLocation("Dublin or Germany (Berlin or Remote)")).toEqual({ city: null, country: null });
    expect(parseLocation("")).toEqual({ city: null, country: null });
  });
});

describe("work mode, employment type and category inference", () => {
  it("work mode is conservative", () => {
    expect(workModeFromField("OnSite")).toBe("onsite");
    expect(workModeFromField("unspecified")).toBeNull();
    expect(workModeFromLocation("Remote - India")).toBe("remote");
    expect(workModeFromLocation("Berlin or Remote")).toBe("unknown");
    expect(workModeFromLocation("Hybrid - Pune")).toBe("hybrid");
    expect(workModeFromLocation("Chicago")).toBe("unknown");
  });

  it("employment type", () => {
    expect(employmentTypeFrom("Full-time")).toBe("full_time");
    expect(employmentTypeFrom("Unbefristeter arbeitsvertrag", "berufserfahren")).toBe("full_time");
    expect(employmentTypeFrom("Befristeter arbeitsvertrag")).toBe("temporary");
    expect(employmentTypeFrom("Student college", "internship")).toBe("internship");
    expect(employmentTypeFrom("contract")).toBe("contract");
    expect(employmentTypeFrom(undefined)).toBe("unknown");
  });

  it.each([
    ["Senior Full-Stack Engineer", "Full Stack"],
    ["Frontend Developer (React)", "Frontend"],
    ["Backend Engineer, Payments", "Backend"],
    ["Java Developer", "Java"],
    ["JavaScript Engineer", "Software"],
    ["Data Analyst", "Data Analyst"],
    ["SDET II", "QA"],
    ["Product Designer", "UI/UX"],
    ["Software Engineer, Android", "Software"],
    ["Account Executive", "Other"],
  ])("%s → %s", (title, cat) => {
    expect(inferCategory(title)).toBe(cat);
  });

  it("dedupe key ignores case, punctuation, company suffixes and gender tags", () => {
    expect(dedupeKey("Acme GmbH", "Backend Engineer (m/w/d)", "Berlin")).toBe(dedupeKey("acme", "Backend  Engineer", "BERLIN"));
    expect(dedupeKey("Acme", "Backend Engineer", "Berlin")).not.toBe(dedupeKey("Acme", "Backend Engineer", "Munich"));
  });
});

describe("JOB_SOURCE_BOARDS override", () => {
  it("parses provider:token[:domain[:name]] and reports invalid entries", () => {
    const { boards, invalid } = parseBoardsOverride("greenhouse:stripe, lever:paytm:paytm.com:Paytm Ltd, workday:x, ashby:");
    expect(boards).toEqual([
      expect.objectContaining({ provider: "greenhouse", token: "stripe", name: "Stripe", domain: "stripe.com" }),
      expect.objectContaining({ provider: "lever", token: "paytm", name: "Paytm Ltd", domain: "paytm.com" }),
    ]);
    expect(invalid).toEqual(["workday:x", "ashby:"]);
  });
});
