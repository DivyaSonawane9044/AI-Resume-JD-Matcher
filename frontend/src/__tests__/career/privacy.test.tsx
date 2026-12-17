import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import Privacy from "../../pages/career/Privacy";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { renderWithProviders } from "../renderWithProviders";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const user = (isDemo = false) => ({ id: "u1", name: "Asha", email: "asha@example.com", theme: null, isDemo, createdAt: "2026-01-01" });
const summary = {
  collections: [
    { model: "Analysis", collection: "analyses", label: "Resume analyses", count: 3 },
    { model: "ChatMessage", collection: "chatmessages", label: "Chats with Divya", count: 12 },
  ],
  total: 15,
};

function mockApi({ isDemo = false, deleteResponse = () => new Response(null, { status: 204 }) } = {}) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith("/auth/me")) return json({ user: user(isDemo) });
    if (url.endsWith("/privacy/summary")) return json(summary);
    if (url.endsWith("/privacy/account") && init?.method === "DELETE") return deleteResponse();
    return json({ error: { code: "NOT_FOUND", message: "nope" } }, 404);
  });
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

function renderPage() {
  return renderWithProviders(
    <ToastProvider>
      <Routes>
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/" element={<p>Home page</p>} />
      </Routes>
    </ToastProvider>,
    { route: "/privacy" },
  );
}

describe("Privacy page", () => {
  it("shows counts per data type and the cache note", async () => {
    mockApi();
    renderPage();
    expect(await screen.findByText("Resume analyses")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("15")).toBeInTheDocument();
    expect(screen.getByText(/cached for 30 days/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Download my data" })).toBeInTheDocument();
  });

  it("needs DELETE and a password, confirms in a dialog, then clears the cache and goes home", async () => {
    const fetchMock = mockApi();
    const { client } = renderPage();
    await screen.findByText("Resume analyses");

    const submit = screen.getByRole("button", { name: "Delete my account" });
    expect(submit).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Type "DELETE" to confirm'), "DELETE");
    await userEvent.type(screen.getByLabelText("Your password"), "secret123");
    expect(submit).toBeEnabled();

    await userEvent.click(submit);
    const dialog = screen.getByRole("alertdialog", { name: "Delete your account permanently?" });
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    await waitFor(() => expect(submit).toHaveFocus());

    await userEvent.click(submit);
    await userEvent.click(screen.getByRole("button", { name: "Yes, delete everything" }));

    expect(await screen.findByText("Home page")).toBeInTheDocument();
    const call = fetchMock.mock.calls.find(([u, i]) => String(u).endsWith("/privacy/account") && i?.method === "DELETE");
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ confirm: "DELETE", password: "secret123" });
    expect(client.getQueryData(["privacy", "summary"])).toBeUndefined();
    expect(client.getQueryData(["me"])).toBeNull();
  });

  it("shows the server's error and returns focus to the password field", async () => {
    mockApi({ deleteResponse: () => json({ error: { code: "WRONG_PASSWORD", message: "That password is incorrect." } }, 403) });
    renderPage();
    await screen.findByText("Resume analyses");
    await userEvent.type(screen.getByLabelText('Type "DELETE" to confirm'), "DELETE");
    await userEvent.type(screen.getByLabelText("Your password"), "nope1234");
    await userEvent.click(screen.getByRole("button", { name: "Delete my account" }));
    await userEvent.click(screen.getByRole("button", { name: "Yes, delete everything" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("That password is incorrect.");
    await waitFor(() => expect(screen.getByLabelText("Your password")).toHaveFocus());
    expect(screen.queryByText("Home page")).not.toBeInTheDocument();
  });

  it("explains that the demo account can't be deleted", async () => {
    mockApi({ isDemo: true });
    renderPage();
    expect(await screen.findByText(/shared demo account, which can't be deleted/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete my account" })).not.toBeInTheDocument();
  });
});
