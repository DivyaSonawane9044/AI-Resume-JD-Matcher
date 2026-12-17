import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import CodeProblem from "../../pages/career/CodeProblem";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { renderWithProviders } from "../renderWithProviders";
import type { TestRun } from "../../lib/career/sandbox";

// The real sandbox needs a browser (iframe + worker); here we only check the page's flow.
const runTests = vi.fn();
vi.mock("../../lib/career/sandbox", () => ({ SANDBOX_TIMEOUT_MS: 3000, runTests: (...a: unknown[]) => runTests(...a) }));

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  runTests.mockReset();
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const problem = {
  id: 1,
  slug: "two-sum",
  title: "Pair With Target Sum",
  difficulty: "easy",
  tags: ["arrays", "hashing"],
  functionName: "twoSum",
  signature: "twoSum(nums: number[], target: number): number[]",
  statement: "Return the indices of the two numbers that add up to `target`.",
  starterCode: "function twoSum(nums, target) {\n}\n",
  hint: "Use a Map from value to index.",
  examples: [
    { args: [[3, 8, 11, 5], 13], expected: [1, 3] },
    { args: [[4, 4], 8], expected: [0, 1] },
  ],
  hiddenTestCount: 1,
  testCount: 3,
  solved: false,
  attempted: false,
};
const allTests = [...problem.examples, { args: [[1, 2], 3], expected: [0, 1] }];

const runOf = (passed: number, total: number): TestRun => ({
  outcomes: Array.from({ length: total }, (_, i) => ({ index: i, args: allTests[i]!.args, expected: allTests[i]!.expected, status: i < passed ? "passed" : "failed", actual: i < passed ? allTests[i]!.expected : [9, 9], ms: 1 })),
  passed,
  total,
  error: null,
  timedOut: false,
  console: [{ level: "log", text: "debug", test: 0 }],
  durationMs: 5,
});

describe("CodeProblem page", () => {
  it("runs the examples, submits every test, records the result and celebrates", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/code/problems/two-sum/tests")) return json({ slug: "two-sum", functionName: "twoSum", tests: allTests });
      if (url.endsWith("/code/problems/two-sum")) return json({ problem });
      if (url.endsWith("/code/submissions") && init?.method === "POST") return json({ submission: {}, accepted: true, firstSolve: true }, 201);
      return json({ error: { code: "NOT_FOUND", message: "x" } }, 404);
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const user = userEvent.setup();
    renderWithProviders(
      <ToastProvider>
        <Routes>
          <Route path="/code/:slug" element={<CodeProblem />} />
        </Routes>
      </ToastProvider>,
      { route: "/code/two-sum" },
    );

    expect(await screen.findByRole("heading", { name: /Pair With Target Sum/ })).toBeInTheDocument();
    expect(screen.getByText("twoSum([3, 8, 11, 5], 13)")).toBeInTheDocument();

    const hint = screen.getByRole("button", { name: "Show hint" });
    expect(hint).toHaveAttribute("aria-expanded", "false");
    await user.click(hint);
    expect(screen.getByText("Use a Map from value to index.")).toBeInTheDocument();

    runTests.mockResolvedValueOnce(runOf(1, 2));
    await user.click(screen.getByRole("button", { name: "Run examples" }));
    expect(await screen.findByText("1 of 2 examples passed")).toBeInTheDocument();
    expect(runTests).toHaveBeenLastCalledWith(problem.starterCode, "twoSum", problem.examples);
    expect(screen.getByRole("table", { name: "Example results" })).toBeInTheDocument();
    expect(screen.getByText("[test 1] debug")).toBeInTheDocument();

    runTests.mockResolvedValueOnce(runOf(3, 3));
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByText("All 3 tests passed!")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(/First solve/)).toBeInTheDocument());
    expect(runTests).toHaveBeenLastCalledWith(problem.starterCode, "twoSum", allTests);
    const post = fetchMock.mock.calls.find(([, i]) => i?.method === "POST");
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ slug: "two-sum", code: problem.starterCode, passed: 3, total: 3 });
  });
});
