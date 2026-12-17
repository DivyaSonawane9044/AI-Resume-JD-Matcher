import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CodeQuest from "../../pages/career/CodeQuest";
import { CodeEditor } from "../../components/career/code/CodeEditor";
import { renderWithProviders } from "../renderWithProviders";
import { useState } from "react";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const problems = [
  { id: 1, slug: "two-sum", title: "Pair With Target Sum", difficulty: "easy", tags: ["arrays", "hashing"], testCount: 9, solved: true, attempted: true },
  { id: 2, slug: "balanced-brackets", title: "Balanced Brackets", difficulty: "easy", tags: ["stack", "strings"], testCount: 10, solved: false, attempted: true },
  { id: 3, slug: "coin-change", title: "Fewest Coins", difficulty: "medium", tags: ["dp"], testCount: 9, solved: false, attempted: false },
  { id: 4, slug: "edit-distance", title: "Edit Distance", difficulty: "hard", tags: ["dp", "strings"], testCount: 9, solved: false, attempted: false },
];
const stats = {
  solved: { easy: 1, medium: 0, hard: 0, total: 1 },
  totals: { easy: 2, medium: 1, hard: 1, total: 4 },
  attempted: 2,
  submissions: 3,
  streakDays: 4,
  recent: [{ id: "s1", slug: "two-sum", title: "Pair With Target Sum", difficulty: "easy", passed: 9, total: 9, accepted: true, createdAt: "2026-12-16T10:00:00Z" }],
};

describe("CodeQuest page", () => {
  it("shows progress and filters problems by difficulty, topic, status and search", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/code/problems")) return json({ problems });
      if (url.includes("/code/stats")) return json(stats);
      return json({ error: { code: "NOT_FOUND", message: "x" } }, 404);
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const user = userEvent.setup();
    renderWithProviders(<CodeQuest />);

    expect(await screen.findByText("4 of 4 problems")).toBeInTheDocument();
    // Stats header
    expect(screen.getByText("Practice streak")).toBeInTheDocument();
    expect(screen.getByText(/days in a row/)).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u]) => /\/code\/stats\?tzOffset=-?\d+/.test(String(u)))).toBe(true);

    // Rows link to the problem page and announce their status.
    const row = screen.getByRole("link", { name: /1\.\s*Pair With Target Sum/ });
    expect(row).toHaveAttribute("href", "/code/two-sum");
    expect(within(row).getByLabelText("Solved")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Difficulty"), "easy");
    expect(screen.getByText("2 of 4 problems")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Status"), "attempted");
    expect(screen.getByText("1 of 4 problems")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Balanced Brackets/ })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Status"), "all");
    await user.selectOptions(screen.getByLabelText("Difficulty"), "all");
    await user.selectOptions(screen.getByLabelText("Topic"), "dp");
    expect(screen.getByText("2 of 4 problems")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Search"), "zzz");
    expect(screen.getByText("No problems match")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByText("4 of 4 problems")).toBeInTheDocument();
  });
});

function Harness({ onRun }: { onRun: () => void }) {
  const [code, setCode] = useState("");
  return <CodeEditor label="Editor" value={code} onChange={setCode} onRun={onRun} />;
}

describe("CodeEditor", () => {
  it("indents with Tab, runs with Ctrl+Enter, and lets Esc+Tab leave", async () => {
    const onRun = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <Harness onRun={onRun} />
        <button type="button">After</button>
      </>,
    );
    const editor = screen.getByRole("textbox", { name: "Editor" });
    await user.click(editor);
    await user.keyboard("{Tab}x");
    expect(editor).toHaveValue("  x");
    expect(editor).toHaveFocus();

    await user.keyboard("{Control>}{Enter}{/Control}");
    expect(onRun).toHaveBeenCalledTimes(1);

    await user.keyboard("{Escape}");
    expect(screen.getByText("Tab now moves focus out of the editor.")).toBeInTheDocument();
    await user.keyboard("{Tab}");
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
  });
});
