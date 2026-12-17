import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FreshnessBadge } from "../../components/career/FreshnessBadge";
import { ApplicationOutlook, FIT_ESTIMATE_NOTE } from "../../components/career/ApplicationOutlook";
import type { ApplicationOutlook as Outlook, Freshness } from "../../types/career/insights";

const older: Freshness = {
  label: "Older posting",
  ageDays: 45,
  caution: "medium",
  reasons: ["Posted 45 days ago", "No salary listed", "Detailed job description (812 characters)"],
  warnings: ["Posted 45 days ago", "No salary listed"],
  summary: "Posted 45 days ago; No salary listed",
};

const outlook: Outlook = {
  score: 64,
  label: "Worth a try",
  reasons: ["Matches 8 of 11 listed skills (profile match 60/100)", "Posted 3 days ago", "Your reply rate on LinkedIn: 2 of 10"],
  factors: [
    { name: "Profile match", score: 60, weight: 0.65 },
    { name: "Posting freshness", score: 100, weight: 0.2 },
    { name: "Your reply rate", score: 50, weight: 0.15 },
  ],
  note: FIT_ESTIMATE_NOTE,
};

describe("<FreshnessBadge />", () => {
  it("shows an icon plus text label and reveals the evidence on demand", async () => {
    const { container } = render(<FreshnessBadge freshness={older} />);
    const button = screen.getByRole("button", { name: /Older posting/ });
    expect(button).toHaveAccessibleName(expect.stringContaining("Posted 45 days ago; No salary listed"));
    expect(container.querySelector("svg")).not.toBeNull();
    expect(button).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Detailed job description (812 characters)")).toBeInTheDocument();
    expect(screen.getAllByText("Worth checking:")).toHaveLength(2);

    await userEvent.keyboard("{Escape}");
    expect(button).toHaveAttribute("aria-expanded", "false");
  });
});

describe("<ApplicationOutlook />", () => {
  it("labels itself a fit estimate and explains every factor", async () => {
    render(<ApplicationOutlook outlook={outlook} />);
    expect(screen.getByRole("region", { name: "Fit estimate" })).toBeInTheDocument();
    expect(screen.getByText("Worth a try")).toBeInTheDocument();
    expect(screen.getByText(/64\/100/)).toBeInTheDocument();
    expect(screen.getByText(FIT_ESTIMATE_NOTE)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "How this is worked out" }));
    expect(screen.getByText("Your reply rate on LinkedIn: 2 of 10")).toBeVisible();
    expect(screen.getByText(/Profile match 60\/100 × 65%/)).toBeVisible();
    expect(document.body.textContent).not.toMatch(/chance|probab/i);
  });
});
