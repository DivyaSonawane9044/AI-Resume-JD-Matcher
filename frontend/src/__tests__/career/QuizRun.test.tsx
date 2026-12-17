import { afterEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { renderWithProviders } from "../renderWithProviders";
import QuizRun from "../../pages/career/QuizRun";
import type { QuizAttempt } from "../../types/career/quests";

const inProgress: QuizAttempt = {
  id: "a1",
  track: "aptitude",
  topic: "",
  difficulty: "mixed",
  status: "in_progress",
  requestedSource: "bank",
  source: "bank",
  mockReason: null,
  note: "",
  timeLimitSec: 150,
  remainingSec: 150,
  startedAt: "2026-12-01T00:00:00Z",
  submittedAt: null,
  total: 2,
  questions: [
    { id: "apt-09", text: "What is 35% of 240?", options: ["72", "84", "96", "88"], topic: "Quantitative" },
    { id: "apt-16", text: "Which number does not belong: 25, 49, 63, 81?", options: ["25", "49", "63", "81"], topic: "Logical reasoning" },
  ],
  result: null,
};

const submitted: QuizAttempt = {
  ...inProgress,
  status: "submitted",
  remainingSec: 0,
  submittedAt: "2026-12-01T00:01:00Z",
  questions: [
    { ...inProgress.questions[0]!, answerIndex: 1, explanation: "10% of 240 is 24, so 35% is 84.", choiceIndex: 1, correct: true },
    { ...inProgress.questions[1]!, answerIndex: 2, explanation: "63 is not a perfect square.", choiceIndex: 0, correct: false },
  ],
  result: {
    score: 50,
    correct: 1,
    total: 2,
    durationSec: 40,
    topicBreakdown: [
      { topic: "Quantitative", correct: 1, total: 1 },
      { topic: "Logical reasoning", correct: 0, total: 1 },
    ],
  },
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

describe("<QuizRun />", () => {
  it("answers with the keyboard and mouse, submits, and shows the review without leaking answers early", async () => {
    const fetchMock = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      const u = String(url);
      if (u.endsWith("/api/quests/a1") && (!init?.method || init.method === "GET")) return json({ attempt: inProgress });
      if (u.endsWith("/api/quests/a1/submit") && init?.method === "POST") return json({ attempt: submitted });
      return json({ error: { code: "NOT_FOUND", message: "nope" } }, 404);
    });
    globalThis.fetch = fetchMock as typeof fetch;
    const user = userEvent.setup();

    renderWithProviders(
      <Routes>
        <Route path="/quests/:attemptId" element={<QuizRun />} />
      </Routes>,
      { route: "/quests/a1" },
    );

    expect(await screen.findByRole("heading", { name: "What is 35% of 240?" })).toBeInTheDocument();
    expect(screen.getByText("Question 1 of 2")).toBeInTheDocument();
    expect(screen.getByText("2:30")).toBeInTheDocument();
    expect(screen.queryByText(/correct answer/i)).not.toBeInTheDocument();

    // "2" on the keyboard picks the second option.
    await user.keyboard("2");
    expect(screen.getByRole("radio", { name: /84/ })).toBeChecked();
    expect(screen.getByText("1 answered")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /next/i }));
    expect(await screen.findByRole("heading", { name: /Which number does not belong/ })).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /25/ }));

    await user.click(screen.getByRole("button", { name: /submit answers/i }));

    const submitCall = fetchMock.mock.calls.find(([u, init]) => String(u).endsWith("/submit") && init?.method === "POST");
    expect(submitCall).toBeDefined();
    const body = JSON.parse(String(submitCall![1]!.body));
    expect(body.responses).toEqual([
      { questionId: "apt-09", choiceIndex: 1 },
      { questionId: "apt-16", choiceIndex: 0 },
    ]);
    expect(typeof body.durationSec).toBe("number");

    expect(await screen.findByRole("heading", { name: "Aptitude Quest: 50%" })).toBeInTheDocument();
    expect(screen.getByText(/1 of 2 correct/)).toBeInTheDocument();
    expect(screen.getByText("63 is not a perfect square.")).toBeInTheDocument();
    expect(screen.getByText("Score by topic")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Table" }));
    expect(screen.getByRole("cell", { name: "Logical reasoning" })).toBeInTheDocument();
  });
});
