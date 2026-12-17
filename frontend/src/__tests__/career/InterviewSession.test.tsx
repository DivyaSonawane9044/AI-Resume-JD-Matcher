import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { renderWithProviders } from "../renderWithProviders";
import { ToastProvider } from "../../components/ui/ToastProvider";
import InterviewSessionPage from "../../pages/career/InterviewSession";
import type { InterviewAnswer, InterviewSession } from "../../types/career/interview";

const session: InterviewSession = {
  id: "s1",
  analysisId: null,
  jobTitle: "Backend Engineer",
  jobDescription: "Build REST APIs with Node.js",
  questions: [
    { id: "q1", type: "behavioural", text: "Tell me about a time you missed a deadline.", whyAsked: "Ownership.", idealPoints: ["Situation", "Result"] },
    { id: "q2", type: "technical", text: "How would you design a rate limiter?", whyAsked: "System design.", idealPoints: ["Algorithm"] },
  ],
  answers: [],
  status: "active",
  readiness: 0,
  source: "mock",
  mockReason: "no_key",
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
};

const answer: InterviewAnswer = {
  questionId: "q1",
  answer: "In my last project the deadline moved. I split the work and we shipped on time.",
  feedback: {
    score: 7,
    star: { situation: true, task: false, action: true, result: true },
    strengths: ["Clear actions you took."],
    improvements: ["Add the missing STAR part: task."],
    missingPoints: [],
    sampleAnswer: "In [project], …",
  },
  source: "mock",
  mockReason: "no_key",
  answeredAt: "2026-12-01T00:01:00Z",
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

afterEach(() => vi.restoreAllMocks());

describe("<InterviewSession />", () => {
  it("shows the current question and submits an answer for feedback", async () => {
    const fetchMock = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      const u = String(url);
      if (u.endsWith("/api/interviews/s1") && (!init?.method || init.method === "GET")) return json({ session });
      if (u.endsWith("/api/interviews/s1/answers") && init?.method === "POST") {
        return json({ session: { ...session, answers: [answer], readiness: 35 }, answer }, 201);
      }
      return json({ error: { code: "NOT_FOUND", message: "nope" } }, 404);
    });
    globalThis.fetch = fetchMock as typeof fetch;

    renderWithProviders(
      <ToastProvider>
        <Routes>
          <Route path="/interview/:id" element={<InterviewSessionPage />} />
        </Routes>
      </ToastProvider>,
      { route: "/interview/s1" },
    );

    expect(await screen.findByRole("heading", { name: "Tell me about a time you missed a deadline." })).toBeInTheDocument();
    expect(screen.getByText("Question 1 of 2")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
    expect(screen.getByText("Demo data")).toBeInTheDocument();
    // jsdom has no Web Speech API, so the mic button is hidden rather than broken
    expect(screen.queryByRole("button", { name: /dictate/i })).not.toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /send answer/i }));
    expect(screen.getByText(/at least 10 characters/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await user.type(screen.getByLabelText("Your answer"), answer.answer);
    await user.click(screen.getByRole("button", { name: /send answer/i }));

    await waitFor(() => expect(screen.getByRole("heading", { name: "Feedback" })).toBeInTheDocument());
    const [, init] = fetchMock.mock.calls.find(([u]) => String(u).endsWith("/answers"))!;
    expect(JSON.parse(String(init!.body))).toEqual({ questionId: "q1", answer: answer.answer });
    expect(screen.getByText("7/10")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "STAR checklist" })).toHaveTextContent(/Task: missing/);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
    expect(screen.getByRole("button", { name: /next question/i })).toBeInTheDocument();
  });
});
