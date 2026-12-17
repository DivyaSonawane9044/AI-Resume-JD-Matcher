import { describe, expect, it } from "vitest";
import {
  aggregateSalaries,
  companyMedians,
  dominantCurrency,
  experienceBand,
  groupByCurrency,
  groupByExperience,
  type SalaryListing,
} from "../../services/career/salaryAggregation.js";

const l = (company: string, min: number, max: number, over: Partial<SalaryListing> = {}): SalaryListing => ({
  title: "Frontend Developer",
  company,
  currency: "INR",
  salaryMin: min,
  salaryMax: max,
  salaryPeriod: "year",
  experienceMin: null,
  ...over,
});

describe("salary aggregation", () => {
  it("groups by currency, skips unusable rows and picks the most common currency", () => {
    const groups = groupByCurrency([
      l("A", 10, 20),
      l("B", 10, 20, { currency: "inr" }),
      l("C", 10, 20, { currency: "USD" }),
      l("D", 0, 0), // no usable figure
      l("E", 10, 20, { currency: null }),
    ]);
    expect([...groups.keys()].sort()).toEqual(["INR", "USD"]);
    expect(groups.get("INR")).toHaveLength(2);
    expect(dominantCurrency(groups)).toBe("INR");
    expect(dominantCurrency(new Map())).toBeNull();
    // Ties resolve alphabetically so the answer is stable.
    expect(dominantCurrency(groupByCurrency([l("A", 1, 2, { currency: "USD" }), l("B", 1, 2, { currency: "EUR" })]))).toBe("EUR");
  });

  it("annualises monthly pay and reports percentiles in the dominant currency", () => {
    const report = aggregateSalaries([
      l("Acme", 1_000_000, 1_400_000), // 1.2M
      l("Acme", 1_400_000, 1_800_000), // 1.6M
      l("Globex", 150_000, 150_000, { salaryPeriod: "month" }), // 1.8M
      l("Initech", 2_000_000, 2_000_000), // 2.0M
      l("Abroad", 100_000, 120_000, { currency: "USD" }),
    ]);
    expect(report.currency).toBe("INR");
    expect(report.count).toBe(4);
    expect(report.min).toBe(1_200_000);
    expect(report.max).toBe(2_000_000);
    expect(report.median).toBe(1_700_000);
    expect(report.p25).toBeLessThanOrEqual(report.median!);
    expect(report.p75).toBeGreaterThanOrEqual(report.median!);
    expect(report.sampleSize).toMatch(/^Estimate from 4 listings that disclose salary/);
    expect(report.otherCurrencies).toEqual([{ currency: "USD", count: 1 }]);
    expect(report.currencyNote).toMatch(/1 listing in USD was left out/);
    expect(report.topCompanies).toEqual([{ company: "Acme", median: 1_400_000, count: 2 }]);
  });

  it("removes outliers and says so", () => {
    const report = aggregateSalaries([l("A", 10, 10), l("B", 11, 11), l("C", 12, 12), l("D", 13, 13), l("E", 1000, 1000)]);
    expect(report.count).toBe(4);
    expect(report.max).toBe(13);
    expect(report.sampleSize).toMatch(/1 unusually high or low left out/);
  });

  it("returns no figures (and an honest note) with fewer than 3 listings", () => {
    const report = aggregateSalaries([l("A", 10, 20), l("B", 10, 20)]);
    expect(report).toMatchObject({ currency: "INR", count: 2, median: null, p25: null, topCompanies: [], byExperience: [] });
    expect(report.sampleSize).toMatch(/too few for an estimate/);
    expect(aggregateSalaries([]).sampleSize).toMatch(/None of the matching listings disclose a salary/);
  });

  it("bands by stated experience and needs 3 listings per band", () => {
    expect(experienceBand(null)).toBeNull();
    expect(experienceBand(0)).toBe("0–1 yrs");
    expect(experienceBand(3)).toBe("2–3 yrs");
    expect(experienceBand(5)).toBe("4–6 yrs");
    expect(experienceBand(10)).toBe("7+ yrs");
    const bands = groupByExperience([
      l("A", 5, 5, { experienceMin: 0 }),
      l("B", 6, 6, { experienceMin: 1 }),
      l("C", 7, 7, { experienceMin: 0 }),
      l("D", 20, 20, { experienceMin: 5 }),
      l("E", 21, 21, { experienceMin: 5 }),
    ]);
    expect(bands).toEqual([{ band: "0–1 yrs", count: 3, p25: 6, median: 6, p75: 7 }]);
  });

  it("company medians need 2+ listings and merge names case-insensitively", () => {
    const out = companyMedians([l("Acme", 10, 10), l("acme ", 20, 20), l("Solo", 99, 99), l("Big", 50, 50), l("Big", 70, 70)]);
    expect(out).toEqual([
      { company: "Big", median: 60, count: 2 },
      { company: "Acme", median: 15, count: 2 },
    ]);
  });
});
