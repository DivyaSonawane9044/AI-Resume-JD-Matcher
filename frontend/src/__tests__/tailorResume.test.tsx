import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import TailorResume from "../pages/TailorResume";
import { ToastProvider } from "../components/ui/ToastProvider";
import { wordDiff } from "../lib/resume/wordDiff";
import { buildApplyPayload } from "../lib/resume/tailor";
import { renderWithProviders } from "./renderWithProviders";
import type { TailorChange, TailorPreview } from "../types/resume";

describe("wordDiff", () => {
  it("marks added and removed words and keeps the rest", () => {
    const parts = wordDiff("Worked on the payments service", "Owned the payments reconciliation service");
    expect(parts).toEqual([
      { type: "del", text: "Worked on " },
      { type: "add", text: "Owned " },
      { type: "same", text: "the payments " },
      { type: "add", text: "reconciliation " },
      { type: "same", text: "service" },
    ]);
    // Rebuilding either side from the parts gives the original text back.
    const side = (keep: string) => parts.filter((p) => p.type !== keep).map((p) => p.text).join("");
    expect(side("add")).toBe("Worked on the payments service");
    expect(side("del")).toBe("Owned the payments reconciliation service");
  });

  it("handles empty and identical text", () => {
    expect(wordDiff("", "New summary")).toEqual([{ type: "add", text: "New summary" }]);
    expect(wordDiff("Same text", "Same text")).toEqual([{ type: "same", text: "Same text" }]);
    expect(wordDiff("a b", "")).toEqual([{ type: "del", text: "a b" }]);
  });
});

const change = (over: Partial<TailorChange>): TailorChange => ({
  id: "x",
  kind: "bullet",
  sectionId: "exp",
  itemIndex: 0,
  bulletIndex: 0,
  original: "",
  improved: "",
  reason: "Better.",
  needsReview: false,
  reviewNotes: [],
  ...over,
});

const CHANGES: TailorChange[] = [
  change({ id: "summary", kind: "summary", sectionId: "sum", original: "Backend developer.", improved: "Backend developer. Hands-on with Java, Spring Boot and Docker.", reason: "Leads with the job's skills." }),
  change({ id: "b:exp:0:0", original: "Worked on PostgreSQL query tuning", improved: "Developed PostgreSQL query tuning, reducing [time/cost] by [X%]" }),
  change({
    id: "b:exp:0:1",
    original: "Built REST APIs",
    improved: "Built REST APIs, improving uptime by 40%",
    needsReview: true,
    reviewNotes: ["Uses numbers that aren't in your resume or profile (40). Keep them only if they're accurate."],
  }),
  change({ id: "skills", kind: "skills", sectionId: "sk", itemIndex: null, bulletIndex: null, original: "Technical: Java, PostgreSQL", improved: "Technical: Java, PostgreSQL, Docker" }),
];

describe("buildApplyPayload", () => {
  it("sends only accepted ids, and edits only for accepted, changed, non-skill changes", () => {
    const payload = buildApplyPayload(
      { jobDescription: "JD", jobTitle: "Engineer" },
      CHANGES,
      new Set(["summary", "skills"]),
      { summary: "My own summary", "b:exp:0:0": "Not accepted, so not sent", skills: "ignored" },
    );
    expect(payload).toEqual({ jobDescription: "JD", jobTitle: "Engineer", acceptedChangeIds: ["summary", "skills"], edits: { summary: "My own summary" } });
  });
});

const PREVIEW: TailorPreview = {
  resumeId: "r1",
  jobId: null,
  job: { title: "Backend Engineer", company: "Acme" },
  original: { title: "Priya resume", targetRole: "", templateId: "ats-professional", theme: { accent: "#1d4ed8", font: "inter", fontScale: 1, spacing: "normal", pageMode: "one", paperSize: "a4" }, photo: { show: false, shape: "circle" }, sections: [] },
  tailored: { title: "Priya resume", targetRole: "", templateId: "ats-professional", theme: { accent: "#1d4ed8", font: "inter", fontScale: 1, spacing: "normal", pageMode: "one", paperSize: "a4" }, photo: { show: false, shape: "circle" }, sections: [] },
  changes: CHANGES,
  skills: {
    matched: [
      { term: "Java", importance: "required" },
      { term: "PostgreSQL", importance: "required" },
    ],
    addedFromProfile: [{ term: "Docker", importance: "required" }],
    missing: [
      { term: "Kubernetes", importance: "required" },
      { term: "Kafka", importance: "preferred" },
    ],
  },
  relevantItems: [{ sectionId: "exp", sectionType: "experience", itemIndex: 0, title: "Software Engineer · Finlytics", score: 4, matchedTerms: ["Java", "PostgreSQL"] }],
  scores: { before: { ats: 70, keywordCoverage: 40 }, after: { ats: 80, keywordCoverage: 60 } },
  source: "mock",
  mockReason: "no_key",
};

const RESUME = {
  id: "r1",
  title: "Priya resume",
  targetRole: "",
  templateId: "ats-professional",
  theme: PREVIEW.original.theme,
  photo: PREVIEW.original.photo,
  sections: [],
  parentId: null,
  rootId: null,
  versionLabel: "v1",
  jobId: null,
  jobTitle: null,
  createdFrom: "profile",
  analysisIds: [],
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  atsScore: 70,
  analyses: [],
};

function mockApi() {
  const calls: { url: string; body: unknown }[] = [];
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ url, body });
    if (url.endsWith("/api/resumes") && (init?.method ?? "GET") === "GET") return json({ resumes: [RESUME] });
    if (url.includes("/api/applications")) return json({ error: { code: "NOT_FOUND", message: "Not found" } }, 404);
    if (url.endsWith("/api/profile")) return json({ profile: { personal: { photo: null } } });
    if (url.endsWith("/api/resumes/r1/tailor")) return json(PREVIEW);
    if (url.endsWith("/api/resumes/r1/tailor/apply"))
      return json(
        {
          resume: { ...RESUME, id: "r2", versionLabel: "Tailored: Backend Engineer @ Acme", createdFrom: "tailored", parentId: "r1", rootId: "r1" },
          appliedChangeIds: body.acceptedChangeIds,
          before: { analysisId: "a1", score: 55 },
          after: { analysisId: "a2", score: 68 },
          scores: PREVIEW.scores,
        },
        201,
      );
    return json({ error: { code: "NOT_FOUND", message: url } }, 404);
  }) as typeof fetch;
  return calls;
}

const JD = "We are hiring a Backend Engineer. Requirements: Java, Spring Boot, PostgreSQL, Docker and Kubernetes. Nice to have: Kafka.";

afterEach(() => vi.restoreAllMocks());

describe("Tailor resume page", () => {
  it("shows missing skills as not added, and the accept/reject toggles and edits drive the apply payload", async () => {
    const calls = mockApi();
    const user = userEvent.setup();
    renderWithProviders(
      <ToastProvider>
        <Routes>
          <Route path="/resumes/:id/tailor" element={<TailorResume />} />
        </Routes>
      </ToastProvider>,
      { route: "/resumes/r1/tailor" },
    );

    // Step 1: paste a job (saved jobs 404 → handled as "none").
    await user.type(screen.getByLabelText("Job title"), "Backend Engineer");
    await user.click(screen.getByLabelText("Job description"));
    await user.paste(JD);
    await user.click(screen.getByRole("button", { name: "Optimize my resume for this job" }));

    // Step 2: matched / will add / missing.
    const missing = await screen.findByTestId("skills-missing");
    expect(within(missing).getByText("Kubernetes")).toBeInTheDocument();
    expect(within(missing).getByText(/Not added: you'd need to learn or show this/)).toBeInTheDocument();
    expect(within(screen.getByTestId("skills-add")).getByText("Docker")).toBeInTheDocument();
    expect(within(screen.getByTestId("skills-matched")).getByText("Java")).toBeInTheDocument();
    expect(screen.getByText("Demo data")).toBeInTheDocument();
    expect(calls.find((c) => c.url.endsWith("/tailor"))!.body).toEqual({ jobDescription: JD, jobTitle: "Backend Engineer", company: "" });

    await user.click(screen.getByRole("button", { name: "Review 4 suggested changes" }));

    // Step 3: the change that needs review starts unchecked; the rest are accepted.
    const box = (name: string) => screen.getAllByRole("checkbox", { name }) as HTMLInputElement[];
    await screen.findByText((_, el) => el?.tagName === "P" && el.getAttribute("role") === "status" && !!el.textContent?.startsWith("3 of 4 changes accepted"));
    expect(box("Bullet").map((b) => b.checked)).toEqual([true, false]);
    expect(screen.getByText(/Uses numbers that aren't in your resume or profile \(40\)/)).toBeInTheDocument();

    await user.click(box("Skills order")[0]!); // reject skills
    await user.click(box("Bullet")[1]!); // accept the flagged bullet
    await user.click(screen.getAllByRole("button", { name: "Edit this change" })[0]!); // edit the summary
    const editor = screen.getByLabelText("Your version");
    await user.clear(editor);
    await user.type(editor, "Backend developer building Java services.");

    await user.click(screen.getByRole("button", { name: /Create tailored version \(3\)/ }));
    expect(await screen.findByText("Tailored version saved")).toBeInTheDocument();
    const applied = calls.find((c) => c.url.endsWith("/tailor/apply"))!.body as { acceptedChangeIds: string[]; edits: Record<string, string> };
    expect(applied).toEqual({
      jobDescription: JD,
      jobTitle: "Backend Engineer",
      company: "",
      acceptedChangeIds: ["summary", "b:exp:0:0", "b:exp:0:1"],
      edits: { summary: "Backend developer building Java services." },
    });

    // Step 4: links to both analyses and the builder.
    expect(screen.getByRole("link", { name: /Original's analysis/ })).toHaveAttribute("href", "/analysis/a1");
    expect(screen.getByRole("link", { name: /Tailored version's analysis/ })).toHaveAttribute("href", "/analysis/a2");
    expect(screen.getByRole("link", { name: /Open in builder/ })).toHaveAttribute("href", "/resumes/r2");
  }, 20_000);

  it("Accept none / Accept all toggle every change", async () => {
    mockApi();
    const user = userEvent.setup();
    renderWithProviders(
      <ToastProvider>
        <Routes>
          <Route path="/resumes/:id/tailor" element={<TailorResume />} />
        </Routes>
      </ToastProvider>,
      { route: "/resumes/r1/tailor" },
    );
    await user.click(screen.getByLabelText("Job description"));
    await user.paste(JD);
    await user.click(screen.getByRole("button", { name: "Optimize my resume for this job" }));
    await user.click(await screen.findByRole("button", { name: "Review 4 suggested changes" }));
    await user.click(await screen.findByRole("button", { name: "Accept none" }));
    expect(screen.getByRole("button", { name: /Create tailored version \(0\)/ })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Accept all" }));
    expect(screen.getByRole("button", { name: /Create tailored version \(4\)/ })).toBeEnabled();
  }, 20_000);
});
