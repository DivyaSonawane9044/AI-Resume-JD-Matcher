import { afterEach, describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { AtsChecklist } from "../components/analysis/AtsChecklist";
import { Tabs } from "../components/ui/Tabs";
import type { AtsReport } from "../types/api";
import { renderWithProviders } from "./renderWithProviders";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const report: AtsReport = {
  checks: [
    { id: "email", category: "Contact", label: "Email address", status: "pass", reason: "Found a@b.co.", fix: "Nothing to change." },
    { id: "phone", category: "Contact", label: "Phone number", status: "warn", reason: "No phone number found.", fix: "Add a phone number." },
    { id: "layout", category: "Formatting", label: "No tables or columns", status: "fail", reason: "Looks like columns.", fix: "Use one column.", details: ["Headings share a line"] },
  ],
  summary: { pass: 1, warn: 1, fail: 1, total: 3, score: 50 },
};

describe("<AtsChecklist />", () => {
  it("shows the summary counts and lists failures first, with fixes only for problems", async () => {
    globalThis.fetch = (async () => json({ report })) as typeof fetch;
    renderWithProviders(<AtsChecklist analysisId="abc" />);

    const list = await screen.findByRole("list", { name: "ATS checks" });
    const items = within(list).getAllByRole("listitem").filter((li) => li.parentElement === list);
    expect(items.map((li) => within(li).getByRole("heading").textContent)).toEqual(["No tables or columns", "Phone number", "Email address"]);
    expect(screen.getByText("1 of 3 checks passed", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("Use one column.")).toBeInTheDocument();
    expect(screen.queryByText("Nothing to change.")).toBeNull();
    expect(screen.getByText("Headings share a line")).toBeInTheDocument();
  });

  it("shows an error state with a retry button", async () => {
    let calls = 0;
    globalThis.fetch = (async () => (++calls === 1 ? json({ error: { code: "X", message: "Server is down" } }, 500) : json({ report }))) as typeof fetch;
    renderWithProviders(<AtsChecklist analysisId="abc" />);

    expect(await screen.findByText("Server is down")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByRole("list", { name: "ATS checks" })).toBeInTheDocument();
  });
});

describe("<Tabs />", () => {
  function Harness() {
    const [v, setV] = useState<"a" | "b" | "c">("a");
    return <Tabs tabs={[{ id: "a", label: "A" }, { id: "b", label: "B" }, { id: "c", label: "C" }]} value={v} onChange={setV} label="Views" idPrefix="t" />;
  }

  it("supports arrow-key navigation with roving tabindex", async () => {
    renderWithProviders(<Harness />);
    const [a, b, c] = screen.getAllByRole("tab");
    expect(a).toHaveAttribute("aria-selected", "true");
    expect(b).toHaveAttribute("tabindex", "-1");

    a!.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(b).toHaveAttribute("aria-selected", "true");
    expect(b).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(c).toHaveAttribute("aria-selected", "true");
  });
});
