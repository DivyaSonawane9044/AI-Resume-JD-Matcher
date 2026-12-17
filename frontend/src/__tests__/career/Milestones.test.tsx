import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderWithProviders } from "../renderWithProviders";
import Milestones from "../../pages/career/Milestones";
import type { Badge, MilestonesReport } from "../../types/career/milestones";

const badge = (over: Partial<Badge> & Pick<Badge, "id" | "title">): Badge => ({
  description: "desc",
  howToEarn: "Do the thing.",
  tier: "bronze",
  category: "resume",
  earned: false,
  earnedAt: null,
  progress: { current: 0, target: 1 },
  available: true,
  link: "/analyze",
  ...over,
});

const report: MilestonesReport = {
  badges: [
    badge({ id: "first-analysis", title: "First scan", earned: true, earnedAt: "2026-12-01T10:00:00.000Z", progress: { current: 1, target: 1 } }),
    badge({ id: "analyses-5", title: "Tailor in training", howToEarn: "Run 5 resume analyses.", progress: { current: 2, target: 5 } }),
    badge({ id: "video-resume", title: "On camera", available: false }),
  ],
  earnedCount: 1,
  total: 3,
  streak: { current: 2, longest: 4, activeToday: true, lastActiveDay: "2026-12-17" },
  xp: { xp: 10, level: 1, levelXp: 10, nextLevelXp: 100 },
};

function mockFetch(body: unknown) {
  globalThis.fetch = vi.fn(async () => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } })) as typeof fetch;
}

afterEach(() => vi.restoreAllMocks());

describe("<Milestones />", () => {
  it("renders earned and locked badges from the API, with progress for locked ones", async () => {
    mockFetch(report);
    renderWithProviders(<Milestones />);

    const earned = (await screen.findByRole("heading", { name: "Earned (1)" })).closest("section")!;
    expect(within(earned).getByText("First scan")).toBeInTheDocument();
    expect(within(earned).getByText(/^Earned .*2026/)).toBeInTheDocument();
    expect(within(earned).queryByText("Tailor in training")).not.toBeInTheDocument();

    const locked = screen.getByRole("heading", { name: "Still to earn (2)" }).closest("section")!;
    expect(within(locked).getByText("Run 5 resume analyses.")).toBeInTheDocument();
    expect(within(locked).getByRole("progressbar", { name: "Tailor in training progress" })).toHaveAttribute("aria-valuenow", "2");
    expect(within(locked).getByText("This feature isn't available yet.")).toBeInTheDocument();

    expect(screen.getByText("2 days")).toBeInTheDocument();
    expect(screen.getByText("Level 1")).toBeInTheDocument();
    expect(globalThis.fetch).toHaveBeenCalledWith("/api/milestones", expect.anything());
  });

  it("celebrates badges earned since the last visit, once", async () => {
    localStorage.setItem("rjm-milestones-seen", JSON.stringify([]));
    mockFetch(report);
    const first = renderWithProviders(<Milestones />);
    expect(await screen.findByText("New since your last visit")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("rjm-milestones-seen")!)).toEqual(["first-analysis"]);
    first.unmount();

    renderWithProviders(<Milestones />);
    await screen.findByRole("heading", { name: "Earned (1)" });
    expect(screen.queryByText("New since your last visit")).not.toBeInTheDocument();
  });
});
