import { describe, expect, it } from "vitest";
import { bestIndices, computeOfferNumbers, computeOne, estimateIncomeTax } from "../../services/career/offers.js";

describe("estimateIncomeTax (new regime, FY 2026-27)", () => {
  it("is zero up to ₹12L taxable (₹12.75L salary) thanks to the 87A rebate", () => {
    expect(estimateIncomeTax(0)).toBe(0);
    expect(estimateIncomeTax(1_000_000)).toBe(0);
    expect(estimateIncomeTax(1_275_000)).toBe(0);
  });

  it("applies marginal relief just above the rebate limit", () => {
    // taxable 12.25L: slab tax 63,750, capped at the 25,000 earned above 12L, + 4% cess
    expect(estimateIncomeTax(1_300_000)).toBe(26_000);
  });

  it("applies the slabs and cess", () => {
    // taxable 19.25L: 20k + 40k + 60k + 65k = 1,85,000 → +4% = 1,92,400
    expect(estimateIncomeTax(2_000_000)).toBe(192_400);
    // taxable 29.25L: 20k + 40k + 60k + 80k + 1L + 1,57,500 = 4,57,500 → 4,75,800
    expect(estimateIncomeTax(3_000_000)).toBe(475_800);
  });

  it("adds a 10% surcharge above ₹50L taxable", () => {
    const base = 20_000 + 40_000 + 60_000 + 80_000 + 100_000 + (6_000_000 - 75_000 - 2_400_000) * 0.3;
    expect(estimateIncomeTax(6_000_000)).toBe(Math.round(base * 1.1 * 1.04));
  });
});

describe("computeOne", () => {
  it("computes PF, monthly in-hand and first-year cash", () => {
    const n = computeOne({ company: "A", ctcAnnual: 2_100_000, fixed: 1_800_000, variable: 200_000, joiningBonus: 100_000 });
    expect(n.employeePfAnnual).toBe(86_400); // 12% of basic (40% of fixed)
    expect(n.taxOnFixedAnnual).toBe(150_800);
    expect(n.monthlyInHand).toBe(130_033); // (18L − 86,400 − 2,400 − 1,50,800) / 12
    expect(n.taxFirstYear).toBe(214_500);
    expect(n.firstYearCash).toBe(1_796_700);
    expect(n.nonCashAnnual).toBe(100_000);
    expect(n.fixedSharePct).toBe(85.7);
  });
});

describe("computeOfferNumbers", () => {
  it("marks the best offer per row, with ties and neutral rows", () => {
    const { rows, numbers, disclaimer } = computeOfferNumbers([
      { company: "A", ctcAnnual: 1_500_000, fixed: 1_400_000, variable: 0, joiningBonus: 0 },
      { company: "B", ctcAnnual: 1_800_000, fixed: 1_400_000, variable: 300_000, joiningBonus: 50_000 },
    ]);
    expect(numbers).toHaveLength(2);
    const row = (k: string) => rows.find((r) => r.key === k)!;
    expect(row("ctcAnnual").bestIndices).toEqual([1]);
    expect(row("fixed").bestIndices).toEqual([]); // tie across all offers → no highlight
    expect(row("monthlyInHand").bestIndices).toEqual([]); // same fixed → same monthly in-hand
    expect(row("fixedSharePct").bestIndices).toEqual([0]);
    expect(row("nonCashAnnual").bestIndices).toEqual([]); // both ₹1L non-cash → tie
    expect(row("taxFirstYear").bestIndices).toEqual([]); // neutral row
    expect(disclaimer).toMatch(/not tax advice/i);
  });

  it("bestIndices handles higher/lower/null and partial ties", () => {
    expect(bestIndices([1, 3, 3], "higher")).toEqual([1, 2]);
    expect(bestIndices([1, 3, 2], "lower")).toEqual([0]);
    expect(bestIndices([5, 5], "higher")).toEqual([]);
    expect(bestIndices([1, 2], null)).toEqual([]);
  });
});
