import { describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MatchBreakdown } from "../components/jobs/MatchBreakdown";
import { MatchRing } from "../components/jobs/MatchRing";
import { RiskFlagList } from "../components/jobs/RiskFlags";
import { formatExperience, formatSalary } from "../lib/jobsFormat";
import type { JobMatch } from "../types/jobs";

const match: JobMatch = {
  overall: 72,
  skills: { score: 50, weight: 40, matched: ["Node.js", "MongoDB"], missing: ["Docker", "AWS"], reason: "You have 2 of the 4 skills this listing mentions." },
  experience: { score: 100, weight: 20, reason: "Asks for 2–4 years; you have 3." },
  role: { score: 80, weight: 10, reason: 'The title matches your target role "Backend Developer".' },
  location: { score: null, weight: 10, reason: "You haven't set preferred locations." },
  salary: { score: null, weight: 10, reason: "The listing doesn't disclose a salary." },
  workMode: { score: null, weight: 5, reason: "You haven't set a work-mode preference." },
  jobType: { score: null, weight: 5, reason: "You haven't set a job-type preference." },
  excluded: [
    { dimension: "location", reason: "You haven't set preferred locations." },
    { dimension: "salary", reason: "The listing doesn't disclose a salary." },
    { dimension: "workMode", reason: "You haven't set a work-mode preference." },
    { dimension: "jobType", reason: "You haven't set a job-type preference." },
  ],
  recommendation: "Good match. Tailor your resume to cover Docker, AWS.",
};

describe("<MatchBreakdown />", () => {
  it("shows a bar per scored dimension with its reason", () => {
    render(<MatchBreakdown match={match} />);
    const meters = screen.getAllByRole("meter");
    expect(meters.map((m) => [m.getAttribute("aria-label"), m.getAttribute("aria-valuenow")])).toEqual([
      ["Skills match", "50"],
      ["Experience match", "100"],
      ["Role match", "80"],
    ]);
    expect(screen.getByText("Asks for 2–4 years; you have 3.")).toBeInTheDocument();
    expect(screen.getByText(match.recommendation)).toBeInTheDocument();
  });

  it("lists unscored dimensions with the reason instead of guessing", () => {
    render(<MatchBreakdown match={match} />);
    const notScored = screen.getByRole("list", { name: "Dimensions not scored" });
    expect(within(notScored).getAllByRole("listitem")).toHaveLength(4);
    expect(within(notScored).getByText(/doesn't disclose a salary/)).toBeInTheDocument();
    expect(screen.queryByRole("meter", { name: "Salary match" })).toBeNull();
  });

  it("shows matched and missing skills", () => {
    render(<MatchBreakdown match={match} />);
    expect(within(screen.getByRole("list", { name: "Matched skills" })).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Node.js", "MongoDB"]);
    expect(within(screen.getByRole("list", { name: "Missing skills" })).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Docker", "AWS"]);
  });
});

describe("<MatchRing />", () => {
  it("shows the breakdown in a tooltip on focus and hides it on Escape", async () => {
    const user = userEvent.setup();
    render(<MatchRing match={match} />);
    const ring = screen.getByRole("button", { name: "Match 72%. Show breakdown." });
    expect(screen.queryByRole("tooltip")).toBeNull();
    await user.tab();
    expect(ring).toHaveFocus();
    const tip = await screen.findByRole("tooltip");
    expect(ring).toHaveAttribute("aria-describedby", tip.id);
    expect(within(tip).getByRole("meter", { name: "Skills match" })).toHaveAttribute("aria-valuenow", "50");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
  });

  it("says there is no score rather than showing a number", () => {
    render(<MatchRing match={{ ...match, overall: null }} />);
    expect(screen.getByRole("button", { name: "Match score not available. Show why." })).toBeInTheDocument();
  });
});

describe("honest formatting", () => {
  it("shows salary and experience only when stated", () => {
    expect(formatSalary({ min: null, max: null, currency: null, period: null, disclosed: false })).toBeNull();
    expect(formatSalary({ min: 170000, max: 200000, currency: "USD", period: "year", disclosed: true })).toBe("$170K – $200K / yr");
    expect(formatExperience(null, null)).toBeNull();
    expect(formatExperience(3, null)).toBe("3+ yrs");
    expect(formatExperience(2, 5)).toBe("2–5 yrs");
  });

  it("risk flags show their evidence and are called warnings", () => {
    render(<RiskFlagList flags={[{ code: "application_fee", severity: "high", evidence: "…must pay a registration fee…" }]} />);
    expect(screen.getByText("Asks for a fee")).toBeInTheDocument();
    expect(screen.getByText("(high warning)")).toBeInTheDocument();
    expect(screen.getByText("…must pay a registration fee…")).toBeInTheDocument();
  });
});
