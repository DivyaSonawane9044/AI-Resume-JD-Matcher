import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OfferComparisonTable } from "../../components/career/OfferComparisonTable";
import { ToastProvider } from "../../components/ui/ToastProvider";
import OfferCompare from "../../pages/career/OfferCompare";
import { emptyOffer, toOfferInput, validateOfferDraft } from "../../lib/career/offers";
import type { ComparisonRow } from "../../types/career/writing";
import { renderWithProviders } from "../renderWithProviders";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const rows: ComparisonRow[] = [
  { key: "monthlyInHand", label: "Est. monthly in-hand", format: "inr", values: [130_033, 120_000], better: "higher", bestIndices: [0] },
  { key: "fixedSharePct", label: "Fixed share of CTC", format: "percent", values: [85.7, 90], better: "higher", bestIndices: [1] },
  { key: "taxFirstYear", label: "Est. income tax, first year", format: "inr", values: [214_500, 150_000], better: null, bestIndices: [] },
];

describe("<OfferComparisonTable />", () => {
  it("marks the best value per row with an icon and a 'Best' label, not just colour", () => {
    renderWithProviders(<OfferComparisonTable companies={["Alpha", "Beta"]} rows={rows} />);
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Measure", "Alpha", "Beta"]);

    const monthly = screen.getByRole("row", { name: /monthly in-hand/i });
    const [alpha, beta] = within(monthly).getAllByRole("cell");
    expect(alpha).toHaveTextContent("₹1,30,033");
    expect(alpha).toHaveTextContent("Best");
    expect(alpha).toHaveAttribute("data-best", "true");
    expect(alpha!.querySelector("svg")).not.toBeNull();
    expect(beta).not.toHaveTextContent("Best");

    expect(within(screen.getByRole("row", { name: /fixed share/i })).getAllByRole("cell")[1]).toHaveTextContent("90%Best");
    // Neutral rows (tax) never get a "best" marker.
    within(screen.getByRole("row", { name: /income tax/i }))
      .getAllByRole("cell")
      .forEach((c) => expect(c).not.toHaveTextContent("Best"));
  });
});

describe("offer form validation", () => {
  it("validates required fields and money rules in lakhs", () => {
    expect(validateOfferDraft(emptyOffer())).toMatchObject({ company: expect.any(String), role: expect.any(String), location: expect.any(String), ctc: "CTC is required.", fixed: "Fixed pay is required." });
    const base = { ...emptyOffer(), company: "A", role: "SDE", location: "Pune" };
    expect(validateOfferDraft({ ...base, ctc: "18", fixed: "20" }).fixed).toMatch(/more than the CTC/);
    expect(validateOfferDraft({ ...base, ctc: "18", fixed: "15", variable: "4" }).variable).toMatch(/more than the CTC/);
    expect(validateOfferDraft({ ...base, ctc: "1800000", fixed: "15" }).ctc).toMatch(/lakhs, not rupees/);
    expect(validateOfferDraft({ ...base, ctc: "abc", fixed: "15" }).ctc).toMatch(/in lakhs/);
    expect(validateOfferDraft({ ...base, ctc: "18.5", fixed: "15", variable: "2", joiningBonus: "1" })).toEqual({});
    expect(toOfferInput({ ...base, ctc: "18.5", fixed: "15", variable: "", joiningBonus: "1" })).toMatchObject({ ctcAnnual: 1_850_000, fixed: 1_500_000, variable: 0, joiningBonus: 100_000 });
  });

  it("shows inline errors and doesn't call the API when the form is invalid", async () => {
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;
    renderWithProviders(
      <ToastProvider>
        <OfferCompare />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Compare offers" }));
    expect(screen.getAllByText("Company is required.")).toHaveLength(2);
    expect(screen.getAllByText("CTC is required.")).toHaveLength(2);
    expect(fetchSpy).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Add another offer" }));
    expect(screen.getAllByRole("group", { name: /^Offer \d/ })).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Up to 3 offers" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Remove offer 3" }));
    await waitFor(() => expect(screen.getAllByRole("group", { name: /^Offer \d/ })).toHaveLength(2));
  });
});
