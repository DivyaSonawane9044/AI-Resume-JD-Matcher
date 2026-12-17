import { afterEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider } from "../../components/ui/ToastProvider";
import CoverLetter from "../../pages/career/CoverLetter";
import { renderWithProviders } from "../renderWithProviders";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const analyses = [{ id: "a1", jobTitle: "Frontend Engineer", company: "", score: 72, source: "mock", mockReason: "sample", resumeFileName: "r.pdf", matchedCount: 5, missingCount: 2, createdAt: "2026-12-01T00:00:00Z" }];
const result = {
  result: {
    letter: { greeting: "Dear Hiring Manager,", paragraphs: ["I built a checkout flow.", "I improved conversion by 35%."], closing: "Yours sincerely,", signature: "Aarav Mehta" },
    highlights: ["Built a React checkout flow"],
    needsReview: [{ paragraph: 1, sentence: "I improved conversion by 35%.", notes: ["Uses numbers that aren't in your resume (35)."] }],
  },
  source: "mock",
  mockReason: "no_key",
  model: null,
  cached: false,
};

describe("<CoverLetter />", () => {
  it("generates from an analysis, flags unverified sentences and lets the user edit and print", async () => {
    const calls: { url: string; body?: unknown }[] = [];
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      return url.endsWith("/analyses") ? json({ analyses }) : json(result);
    }) as typeof fetch;
    const print = vi.spyOn(window, "print").mockImplementation(() => {});

    renderWithProviders(
      <ToastProvider>
        <CoverLetter />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Write my cover letter" }));
    expect(await screen.findByText(/Pick one of your analyses/)).toBeInTheDocument();

    await userEvent.selectOptions(await screen.findByLabelText("Analysis"), "a1");
    await userEvent.click(screen.getByRole("radio", { name: /Friendly/ }));
    await userEvent.click(screen.getByRole("button", { name: "Write my cover letter" }));

    const p2 = await screen.findByLabelText("Paragraph 2");
    expect(calls.at(-1)).toMatchObject({ url: "/api/career/cover-letter", body: { analysisId: "a1", tone: "friendly", length: "standard" } });
    expect(screen.getByText("Check before sending")).toBeInTheDocument();
    expect(screen.getByText("Demo data")).toBeInTheDocument();

    await userEvent.clear(p2);
    await userEvent.type(p2, "Edited paragraph.");
    expect(document.querySelector(".cover-letter-print")).toHaveTextContent("Edited paragraph.");
    await userEvent.click(screen.getByRole("button", { name: "Download PDF" }));
    expect(print).toHaveBeenCalled();
  });
});
