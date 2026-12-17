import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ChatWidget } from "../../components/chat/ChatWidget";
import { CHAT_LANG_KEY, readChatLanguage, saveChatLanguage } from "../../lib/career/chatLanguage";
import { renderWithProviders } from "../renderWithProviders";

// jsdom doesn't implement element scrolling.
if (!Element.prototype.scrollTo) Element.prototype.scrollTo = () => {};

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const analysis = {
  id: "a".repeat(24),
  jobTitle: "Frontend Engineer",
  company: "Acme",
  score: 62,
  source: "mock",
  mockReason: "no_key",
  resumeFileName: "cv.pdf",
  matchedCount: 5,
  missingCount: 3,
  createdAt: "2026-12-01",
};

describe("chat reply language", () => {
  it("reads and saves the stored language, ignoring unknown values", () => {
    expect(readChatLanguage()).toBe("en");
    saveChatLanguage("mr");
    expect(readChatLanguage()).toBe("mr");
    localStorage.setItem(CHAT_LANG_KEY, "fr");
    expect(readChatLanguage()).toBe("en");
  });

  it("lets the user pick a reply language, remembers it, and sends it with messages", async () => {
    localStorage.setItem(CHAT_LANG_KEY, "hinglish");
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/analyses")) return json({ analyses: [analysis] });
      if (url.includes("/chat/")) return json({ messages: [] });
      if (url.endsWith("/chat") && init?.method === "POST") return json({ error: { code: "X", message: "Try later." } }, 503);
      return json({ error: { code: "NOT_FOUND", message: "nope" } }, 404);
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    renderWithProviders(<ChatWidget />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await userEvent.click(screen.getByRole("button", { name: /Ask Divya/ }));

    const select = await screen.findByLabelText("Reply language");
    expect(select).toHaveValue("hinglish");
    await userEvent.selectOptions(select, "hi");
    expect(localStorage.getItem(CHAT_LANG_KEY)).toBe("hi");

    await userEvent.type(screen.getByLabelText("Message Divya"), "Why is my score low?{Enter}");
    await waitFor(() => expect(fetchMock.mock.calls.some(([u, i]) => String(u).endsWith("/chat") && i?.method === "POST")).toBe(true));
    const post = fetchMock.mock.calls.find(([u, i]) => String(u).endsWith("/chat") && i?.method === "POST");
    expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({ message: "Why is my score low?", language: "hi" });
  });
});
