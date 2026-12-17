import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { ScoreRing } from "../components/analysis/ScoreRing";

vi.mock("framer-motion", async (orig) => {
  const mod = await orig<typeof import("framer-motion")>();
  return { ...mod, useReducedMotion: vi.fn(() => false) };
});

describe("<ScoreRing />", () => {
  it.each([
    [88, "Strong match"],
    [62, "Partial match"],
    [31, "Needs work"],
  ])("score %d is labelled '%s' for sighted and screen-reader users", (score, label) => {
    render(<ScoreRing score={score} />);
    expect(screen.getByRole("img", { name: `Match score ${score} out of 100: ${label}` })).toBeInTheDocument();
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it("counts up to the final score", async () => {
    render(<ScoreRing score={73} />);
    await waitFor(() => expect(screen.getByTestId("score-value")).toHaveTextContent("73"), { timeout: 2000 });
  });

  it("clamps out-of-range scores", () => {
    render(<ScoreRing score={140} />);
    expect(screen.getByRole("img", { name: /Match score 100 out of 100/ })).toBeInTheDocument();
  });

  it("shows the final number immediately when the user prefers reduced motion", async () => {
    const fm = await import("framer-motion");
    vi.mocked(fm.useReducedMotion).mockReturnValue(true);
    render(<ScoreRing score={58} />);
    expect(screen.getByTestId("score-value")).toHaveTextContent("58");
  });
});
