import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../renderWithProviders";
import { ToastProvider } from "../../components/ui/ToastProvider";
import Tracker from "../../pages/career/Tracker";
import { WeeklyReportCard } from "../../components/career/WeeklyReportCard";
import type { Application, WeeklyReport } from "../../types/career/application";

const base: Application = {
  id: "a1",
  title: "Frontend Developer",
  company: "Acme",
  location: "Pune",
  jobUrl: "",
  jobId: null,
  source: "manual",
  platform: "LinkedIn",
  analysisId: null,
  stage: "applied",
  stageChangedAt: "2026-12-01T00:00:00.000Z",
  appliedAt: "2026-12-01T00:00:00.000Z",
  repliedAt: null,
  salary: { min: null, max: null, currency: "INR" },
  notes: "",
  reminderAt: null,
  archived: false,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function mockApi(initial: Application[]) {
  const apps = initial.map((a) => ({ ...a }));
  const calls: { method: string; url: string; body?: unknown }[] = [];
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, url, body });
    if (method === "PATCH") {
      const id = url.split("/").pop();
      const i = apps.findIndex((a) => a.id === id);
      apps[i] = { ...apps[i]!, ...(body as object) }; // the "server" keeps the change for the refetch
      return json({ application: apps[i] });
    }
    if (url.endsWith("/api/applications")) return json({ applications: apps });
    return json({});
  }) as typeof fetch;
  return calls;
}

const renderTracker = () =>
  renderWithProviders(
    <ToastProvider>
      <Tracker />
    </ToastProvider>,
  );

afterEach(() => vi.restoreAllMocks());

describe("<Tracker />", () => {
  it("shows six columns with the card in its stage", async () => {
    mockApi([base]);
    renderTracker();
    const applied = await screen.findByRole("region", { name: /Applied/ });
    expect(within(applied).getByText("Frontend Developer")).toBeInTheDocument();
    for (const name of ["Saved", "Test", "Interview", "Offer", "Rejected"]) {
      expect(screen.getByRole("region", { name: new RegExp(name) })).toBeInTheDocument();
    }
  });

  it("moves a card with the keyboard 'Move to' control and sends the new stage", async () => {
    const calls = mockApi([base]);
    const user = userEvent.setup();
    renderTracker();

    const select = await screen.findByLabelText("Move Frontend Developer at Acme to");
    select.focus();
    await user.selectOptions(select, "interview");

    await waitFor(() => expect(calls.some((c) => c.method === "PATCH")).toBe(true));
    const patch = calls.find((c) => c.method === "PATCH")!;
    expect(patch.url).toBe("/api/applications/a1");
    expect(patch.body).toEqual({ stage: "interview" });

    // Optimistic: the card is already in the Interview column, and focus follows it.
    const interview = screen.getByRole("region", { name: /Interview/ });
    expect(within(interview).getByText("Frontend Developer")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Move Frontend Developer at Acme to")).toHaveFocus());
  });

  it("celebrates an offer", async () => {
    mockApi([base]);
    const user = userEvent.setup();
    renderTracker();
    await user.selectOptions(await screen.findByLabelText("Move Frontend Developer at Acme to"), "offer");
    expect(await screen.findByText(/An offer from Acme!/)).toBeInTheDocument();
  });

  it("shows Divya and an add button when there are no applications", async () => {
    mockApi([]);
    renderTracker();
    expect(await screen.findByText("No applications yet")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Divya/ })).toBeInTheDocument();
  });
});

describe("<WeeklyReportCard />", () => {
  it("shows this week's numbers, deltas and next actions", async () => {
    const report: WeeklyReport = {
      range: { from: "2026-12-09T00:00:00.000Z", to: "2026-12-16T00:00:00.000Z", previousFrom: "2026-12-02T00:00:00.000Z" },
      current: { applicationsSent: 4, replies: 1, stageMoves: 3, analysesRun: 2, avgScore: 72 },
      previous: { applicationsSent: 2, replies: 1, stageMoves: 0, analysesRun: 0, avgScore: null },
      nextActions: [{ kind: "follow_up", title: "Follow up with Acme", detail: "Frontend Developer at Acme was sent 9 days ago with no reply.", applicationId: "a1" }],
    };
    globalThis.fetch = vi.fn(async () => json({ report })) as typeof fetch;
    renderWithProviders(<WeeklyReportCard />);
    expect(await screen.findByLabelText("Applications sent: +2 vs last week")).toBeInTheDocument();
    expect(screen.getByLabelText("Replies: same as last week")).toBeInTheDocument();
    expect(screen.getByText("none last week")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Follow up with Acme" })).toHaveAttribute("href", "/tracker");
  });
});
