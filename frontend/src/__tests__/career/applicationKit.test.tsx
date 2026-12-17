import { afterEach, describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider } from "../../components/ui/ToastProvider";
import ApplicationKit from "../../pages/career/ApplicationKit";
import { rangePositions } from "../../lib/career/salary";
import { renderWithProviders } from "../renderWithProviders";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const JOB_ID = "a".repeat(24);

const analyses = [{ id: "an1", jobTitle: "Frontend Engineer", company: "", score: 72, source: "mock", mockReason: "sample", resumeFileName: "r.pdf", matchedCount: 5, missingCount: 2, createdAt: "2026-12-01T00:00:00Z" }];
const applications = [
  { id: "app1", title: "React Engineer", company: "Lever Co", jobId: JOB_ID, stage: "saved" },
  { id: "app2", title: "Manual entry", company: "Elsewhere", jobId: null, stage: "applied" },
];
const mock = { source: "mock", mockReason: "no_key", model: null, cached: false };
const kit = {
  job: { title: "React Engineer", company: "Lever Co" },
  jobId: JOB_ID,
  fit: { coverage: 67, required: 3, matched: ["React", "TypeScript"], missing: ["GraphQL"], note: "Your resume mentions 2 of the 3 skills this job description names." },
  freshness: { label: "Fresh", ageDays: 1, caution: "low", reasons: ["Posted 1 day ago"], warnings: [], summary: "Posted 1 day ago" },
  coverLetter: { result: { letter: { greeting: "Dear Hiring Manager,", paragraphs: ["I build React apps.", "I led 12 engineers."], closing: "Yours sincerely,", signature: "Priya" }, highlights: [], needsReview: [{ paragraph: 1, sentence: "I led 12 engineers.", notes: ["Uses numbers that aren't in your resume (12)."] }] }, ...mock },
  interview: { result: { questions: [{ type: "technical", text: "Walk me through a React project.", whyAsked: "Checks hands-on use.", idealPoints: ["A concrete example"] }] }, ...mock },
  outreach: { result: { connectionNote: "Hi [Name], I'm applying for the React Engineer role at Lever Co.", coldEmail: { subject: "React Engineer application: Priya", body: "Hi [Name],\n\nI've applied." }, needsReview: [] }, ...mock },
  tracker: null,
};

describe("<ApplicationKit />", () => {
  it("builds a kit from a saved job and an analysis, with tabs, review flags and demo badges", async () => {
    const calls: { url: string; body?: unknown }[] = [];
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      if (url.endsWith("/analyses")) return json({ analyses });
      if (url.startsWith("/api/applications")) return json({ applications });
      return json(kit);
    }) as typeof fetch;

    renderWithProviders(
      <ToastProvider>
        <ApplicationKit />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Generate my kit" }));
    expect(await screen.findByText(/Pick one of your saved jobs/)).toBeInTheDocument();

    const saved = await screen.findByLabelText("Saved job");
    // Only applications that came from job search (with a jobId) are offered.
    expect(within(saved).queryByText(/Manual entry/)).not.toBeInTheDocument();
    await userEvent.selectOptions(saved, JOB_ID);
    await userEvent.selectOptions(await screen.findByLabelText("Analysis"), "an1");
    await userEvent.click(screen.getByRole("button", { name: "Generate my kit" }));

    expect(await screen.findByText("Missing from your resume")).toBeInTheDocument();
    expect(calls.at(-1)).toMatchObject({ url: "/api/career/kit", body: { jobId: JOB_ID, analysisId: "an1" } });
    expect(screen.getByText("GraphQL")).toBeInTheDocument();
    expect(screen.getByText(/1 sentence needs checking/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: /Cover letter/ }));
    expect(screen.getByText("Check before sending")).toBeInTheDocument();
    expect(screen.getByText("Demo data")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the cover letter tool" })).toHaveAttribute("href", "/cover-letter");

    await userEvent.click(screen.getByRole("tab", { name: /Messages/ }));
    expect(screen.getByText(/\/300 characters/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: /Interview prep/ }));
    expect(screen.getByText("Walk me through a React project.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "mock interview" })).toHaveAttribute("href", "/interview");
  });

  it("offers the deep-linked job with a save-to-tracker option", async () => {
    globalThis.fetch = (async (url: string) => {
      if (url === `/api/jobs/${JOB_ID}`) return json({ job: { id: JOB_ID, title: "React Engineer", company: { name: "Lever Co" }, location: "Remote" } });
      if (url.endsWith("/analyses")) return json({ analyses });
      return json({ applications: [] });
    }) as typeof fetch;
    renderWithProviders(
      <ToastProvider>
        <ApplicationKit />
      </ToastProvider>,
      { route: `/kit?jobId=${JOB_ID}` },
    );
    expect(await screen.findByRole("link", { name: "React Engineer" })).toHaveAttribute("href", `/jobs/${JOB_ID}`);
    expect(screen.getByRole("tab", { name: "Selected job" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("checkbox", { name: /Save this job/ })).toBeChecked();
  });
});

describe("rangePositions", () => {
  it("places percentiles on the min–max track", () => {
    expect(rangePositions({ min: 0, p25: 25, median: 50, p75: 75, max: 100 })).toEqual({ p25: 25, median: 50, p75: 75 });
    expect(rangePositions({ min: 10, p25: 10, median: 10, p75: 10, max: 10 })).toEqual({ p25: 50, median: 50, p75: 50 });
  });
});
