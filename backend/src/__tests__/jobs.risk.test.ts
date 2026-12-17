import { describe, expect, it } from "vitest";
import { assessContentRisk, assessStatusRisk, checkApplyUrl, checkSalary, findApplicationFee, findPersonalEmails } from "../services/jobs/risk.js";
import { NO_SALARY } from "../services/jobs/normalize.js";

const base = { description: "", applyUrl: "https://boards.greenhouse.io/acme/jobs/1", company: { domain: "acme.com" }, salary: NO_SALARY };

describe("risk flags (warnings with evidence)", () => {
  it("flags requests for an application fee, with the sentence as evidence", () => {
    const flag = findApplicationFee("Great role! Shortlisted candidates must pay a refundable registration fee of Rs 2,000 before the interview.");
    expect(flag).toMatchObject({ code: "application_fee", severity: "high" });
    expect(flag!.evidence).toMatch(/registration fee/);
  });

  it("ignores negated or employer-paid fees", () => {
    expect(findApplicationFee("We never charge an application fee.")).toBeNull();
    expect(findApplicationFee("There is no registration fee at any stage.")).toBeNull();
    expect(findApplicationFee("We reimburse training fees and conference costs.")).toBeNull();
    expect(findApplicationFee("Learning budget covers course and certification training fees")).toBeNull();
  });

  it("flags personal email domains, not company ones", () => {
    expect(findPersonalEmails("Send CVs to hr.acme.jobs@gmail.com today")).toMatchObject({ code: "personal_email", severity: "medium" });
    expect(findPersonalEmails("Questions? careers@acme.com")).toBeNull();
  });

  it("flags non-HTTPS apply links and apply links off the company's domain", () => {
    expect(checkApplyUrl("http://acme.com/apply", "acme.com").map((f) => f.code)).toEqual(["insecure_apply_url"]);
    expect(checkApplyUrl("https://careers.acme.com/apply", "acme.com")).toEqual([]);
    expect(checkApplyUrl("https://jobs.lever.co/acme/1/apply", "acme.com")).toEqual([]);
    expect(checkApplyUrl("https://acme-jobs.example.net/apply", "acme.com")).toEqual([
      expect.objectContaining({ code: "apply_domain_mismatch", severity: "low", evidence: expect.stringContaining("acme-jobs.example.net") }),
    ]);
    // Unknown company domain: nothing to compare against, so no flag.
    expect(checkApplyUrl("https://anything.example.net/apply", null)).toEqual([]);
  });

  it("flags implausible salaries", () => {
    expect(checkSalary({ min: 300, max: 200, currency: "USD", period: "year", disclosed: true })?.code).toBe("implausible_salary");
    expect(checkSalary({ min: 1500, max: 1500, currency: "USD", period: "hour", disclosed: true })?.evidence).toMatch(/unusually high/);
    expect(checkSalary({ min: 2000, max: 3000, currency: "USD", period: "year", disclosed: true })?.evidence).toMatch(/unusually low/);
    expect(checkSalary({ min: 170000, max: 200000, currency: "USD", period: "year", disclosed: true })).toBeNull();
    expect(checkSalary({ min: 14, max: 20, currency: "USD", period: "hour", disclosed: true })).toBeNull();
    expect(checkSalary({ min: 1200000, max: 1800000, currency: "INR", period: "year", disclosed: true })).toBeNull();
    expect(checkSalary(NO_SALARY)).toBeNull();
  });

  it("a clean listing has no flags", () => {
    expect(assessContentRisk({ ...base, description: "Build APIs with Node.js. Email careers@acme.com." })).toEqual([]);
  });

  it("adds stale, expired and duplicate warnings from status", () => {
    const now = new Date("2026-12-16T00:00:00Z");
    const tenDaysAgo = new Date("2026-12-06T00:00:00Z");
    expect(assessStatusRisk({ status: "active", lastVerifiedAt: now }, now)).toEqual([]);
    expect(assessStatusRisk({ status: "stale", lastVerifiedAt: tenDaysAgo }, now)).toEqual([
      { code: "stale_listing", severity: "low", evidence: expect.stringContaining("10 days") },
    ]);
    expect(assessStatusRisk({ status: "expired", lastVerifiedAt: tenDaysAgo, duplicateOf: "abc" }, now).map((f) => f.code)).toEqual([
      "expired_listing",
      "duplicate_listing",
    ]);
  });

  it("never uses the word fraud", () => {
    const all = [
      findApplicationFee("pay a fee"),
      findPersonalEmails("x@gmail.com"),
      ...checkApplyUrl("http://x.net", "acme.com"),
      checkSalary({ min: 3, max: 1, currency: "USD", period: "year", disclosed: true }),
      ...assessStatusRisk({ status: "expired", lastVerifiedAt: new Date(0), duplicateOf: "x" }),
    ];
    expect(JSON.stringify(all)).not.toMatch(/fraud/i);
  });
});
