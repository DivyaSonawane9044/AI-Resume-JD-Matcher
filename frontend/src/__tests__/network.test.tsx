import { afterEach, describe, expect, it } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider } from "../components/ui/ToastProvider";
import { Composer } from "../components/network/Composer";
import RecruiterConnect from "../pages/RecruiterConnect";
import { renderWithProviders } from "./renderWithProviders";
import type { Contact, DraftResponse, NetworkStats, Outreach } from "../types/network";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const contact: Contact = {
  id: "c1",
  name: "Priya Sharma",
  role: "Technical Recruiter",
  company: "Globex",
  specialisation: "",
  profileUrl: "https://www.linkedin.com/in/priya-example",
  email: "priya@globex.example",
  source: "LinkedIn",
  verified: true,
  verifiedAt: "2026-12-01T10:00:00.000Z",
  tags: [],
  notes: "",
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
};

const outreach = (over: Partial<Outreach> = {}): Outreach => ({
  id: "o1",
  contactId: "c1",
  applicationId: null,
  jobId: null,
  kind: "connection_request",
  channel: "linkedin",
  subject: "",
  message: "",
  status: "draft",
  sentAt: null,
  followUpAt: null,
  history: [{ status: "draft", at: "2026-12-16T10:00:00.000Z", note: "" }],
  createdAt: "2026-12-16T10:00:00.000Z",
  updatedAt: "2026-12-16T10:00:00.000Z",
  ...over,
});

type Call = { url: string; method: string; body?: Record<string, unknown> };
function mockApi(routes: Record<string, (call: Call) => Response>) {
  const calls: Call[] = [];
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    const call: Call = { url, method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : undefined };
    calls.push(call);
    const handler = routes[`${call.method} ${url.split("?")[0]}`];
    return handler ? handler(call) : json({ error: { code: "NOT_FOUND", message: `No mock for ${call.method} ${url}` } }, 404);
  }) as typeof fetch;
  return calls;
}

const renderComposer = () =>
  renderWithProviders(
    <ToastProvider>
      <Composer contacts={[contact]} contact={contact} onClose={() => {}} />
    </ToastProvider>,
  );

describe("<Composer />", () => {
  it("counts characters against LinkedIn's 300 limit for connection notes", async () => {
    mockApi({ "GET /api/applications": () => json({ applications: [] }) });
    renderComposer();

    const counter = screen.getByTestId("char-count");
    expect(counter).toHaveTextContent("0 / 300");
    const message = screen.getByLabelText("Message");
    const markSent = screen.getByRole("button", { name: "Mark as sent" });

    fireEvent.change(message, { target: { value: "a".repeat(300) } });
    expect(counter).toHaveTextContent("300 / 300");
    expect(message).not.toHaveAttribute("aria-invalid");
    expect(markSent).toBeEnabled();

    fireEvent.change(message, { target: { value: "a".repeat(301) } });
    expect(counter).toHaveTextContent("301 / 300");
    expect(message).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("LinkedIn allows 300 characters in a connection note. Remove 1 to fit.")).toBeInTheDocument();
    expect(markSent).toBeDisabled();

    // Email has no limit: the counter just counts.
    await userEvent.selectOptions(screen.getByLabelText("Channel"), "email");
    expect(counter).toHaveTextContent("301 characters");
    expect(markSent).toBeEnabled();
  });

  it("generates a draft, lets the user edit it, then marks it as sent and suggests a follow-up", async () => {
    const draft: DraftResponse = {
      draft: {
        kind: "connection_request",
        channel: "linkedin",
        tone: "friendly",
        subject: "",
        message: "Hi Priya, I'm Aarav Mehta, a Frontend Engineer. [why you want to connect] Would love to connect!",
        maxLength: 300,
        length: 92,
        placeholders: ["[why you want to connect]"],
        warnings: [],
      },
      source: "mock",
      mockReason: "no_key",
      model: null,
      cached: false,
      context: { contact: { name: "Priya Sharma", company: "Globex" }, job: null },
    };
    const sentAt = "2026-12-16T10:00:00.000Z";
    const followUpAt = "2026-12-23T12:00:00.000Z";
    const calls = mockApi({
      "GET /api/applications": () => json({ applications: [] }),
      "POST /api/network/draft": () => json(draft),
      "POST /api/network/outreach": (c) => json({ outreach: outreach({ message: String(c.body?.message) }) }, 201),
      "POST /api/network/outreach/o1/status": () =>
        json({ outreach: outreach({ status: "sent", sentAt, followUpAt, history: [...outreach().history, { status: "sent", at: sentAt, note: "" }] }) }),
    });
    renderComposer();

    await userEvent.click(screen.getByRole("radio", { name: "Friendly" }));
    await userEvent.click(screen.getByRole("button", { name: "Generate draft" }));
    const message = screen.getByLabelText("Message");
    await waitFor(() => expect(message).toHaveValue(draft.draft.message));
    expect(calls.find((c) => c.url === "/api/network/draft")!.body).toMatchObject({ kind: "connection_request", tone: "friendly", channel: "linkedin", contactId: "c1" });
    expect(screen.getByText("Demo data")).toBeInTheDocument();
    expect(screen.getByText(/Fill in or delete: \[why you want to connect\]/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open profile/ })).toHaveAttribute("rel", "noopener noreferrer");

    await userEvent.clear(message);
    await userEvent.type(message, "Hi Priya, edited by me.");
    await userEvent.click(screen.getByRole("button", { name: "Mark as sent" }));

    const status = await screen.findByRole("status");
    expect(within(status).getByText(/Marked as sent on/)).toBeInTheDocument();
    expect(within(status).getByText(/We suggest following up on/)).toBeInTheDocument();
    const posted = calls.filter((c) => c.method === "POST").map((c) => c.url);
    expect(posted).toEqual(["/api/network/draft", "/api/network/outreach", "/api/network/outreach/o1/status"]);
    expect(calls.find((c) => c.url === "/api/network/outreach")!.body).toMatchObject({ contactId: "c1", kind: "connection_request", message: "Hi Priya, edited by me." });
    expect(calls.at(-1)!.body).toEqual({ status: "sent" });
    expect(screen.getByLabelText("Follow-up reminder")).toHaveValue("2026-12-23");
  });
});

describe("<RecruiterConnect />", () => {
  const emptyStats: NetworkStats = {
    totals: { contacts: 0, confirmedContacts: 0, outreach: 0, drafts: 0, sent: 0, replied: 0, awaitingReply: 0, overdueFollowUps: 0 },
    overall: { sent: 0, replied: 0, replyRate: null, sampleSize: 0, enoughData: false },
    byKind: [],
    byChannel: [],
    minSample: 5,
  };

  it("shows honest empty states and validates new contacts", async () => {
    const calls = mockApi({
      "GET /api/network/contacts": () => json({ contacts: [] }),
      "GET /api/network/outreach": () => json({ outreach: [] }),
      "GET /api/network/reminders": () => json({ reminders: [], counts: { overdue: 0, due: 0, upcoming: 0 } }),
      "GET /api/network/stats": () => json(emptyStats),
      "POST /api/network/contacts": (c) => json({ contact: { ...contact, ...c.body, id: "c2" } }, 201),
    });
    renderWithProviders(
      <ToastProvider>
        <RecruiterConnect />
      </ToastProvider>,
    );

    expect(await screen.findByText("Add the first person you know")).toBeInTheDocument();
    expect(screen.getByText(/Not enough data yet/)).toHaveTextContent("Not enough data yet (0 of 5 sent)");

    await userEvent.click(screen.getAllByRole("button", { name: "Add contact" })[0]!);
    const drawer = screen.getByRole("dialog", { name: "Add a contact" });
    await userEvent.type(within(drawer).getByLabelText(/Public profile link/), "http://linkedin.com/in/x");
    await userEvent.click(within(drawer).getByRole("button", { name: "Add contact" }));
    expect(within(drawer).getByText("Enter their name.")).toBeInTheDocument();
    expect(within(drawer).getByText(/Paste a full https:\/\/ link/)).toBeInTheDocument();
    expect(calls.some((c) => c.method === "POST")).toBe(false);

    await userEvent.type(within(drawer).getByLabelText("Name"), "Rahul Verma");
    const url = within(drawer).getByLabelText(/Public profile link/);
    await userEvent.clear(url);
    await userEvent.type(url, "https://www.linkedin.com/in/rahul-example");
    await userEvent.click(within(drawer).getByRole("checkbox", { name: /Confirmed by you/ }));
    await userEvent.click(within(drawer).getByRole("button", { name: "Add contact" }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
    expect(calls.find((c) => c.method === "POST")!.body).toMatchObject({ name: "Rahul Verma", profileUrl: "https://www.linkedin.com/in/rahul-example", verified: true });

    await userEvent.click(screen.getByRole("tab", { name: /Follow-ups/ }));
    expect(await screen.findByText("You're all caught up")).toBeInTheDocument();
  });
});
