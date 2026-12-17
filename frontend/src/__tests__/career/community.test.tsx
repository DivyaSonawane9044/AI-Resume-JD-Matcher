import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../renderWithProviders";
import { ToastProvider } from "../../components/ui/ToastProvider";
import Community from "../../pages/career/Community";
import type { CommunityPost } from "../../types/career/community";

const post: CommunityPost = {
  id: "p1",
  title: "How do I explain a career gap?",
  body: "I took a year off to care for family. How should I **explain** it?",
  tags: ["interview"],
  authorName: "Priya S.",
  isAuthor: false,
  upvoteCount: 2,
  upvoted: false,
  commentCount: 0,
  hidden: false,
  pinned: false,
  reportedByMe: false,
  edited: false,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function mockApi() {
  const state = { ...post };
  const calls: { method: string; url: string }[] = [];
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    calls.push({ method, url });
    if (url.includes("/api/auth/me")) return json({ user: { id: "u1", name: "Test User", email: "t@example.com", theme: null, isDemo: false, createdAt: state.createdAt } });
    if (method === "POST" && url.endsWith("/api/community/posts/p1/upvote")) {
      state.upvoted = !state.upvoted;
      state.upvoteCount += state.upvoted ? 1 : -1;
      return json({ post: state });
    }
    if (url.includes("/api/community/posts?")) return json({ posts: [state], nextCursor: null });
    return json({});
  }) as typeof fetch;
  return calls;
}

afterEach(() => vi.restoreAllMocks());

describe("<Community />", () => {
  it("renders the feed and toggles an upvote", async () => {
    const calls = mockApi();
    renderWithProviders(
      <ToastProvider>
        <Community />
      </ToastProvider>,
    );

    expect(await screen.findByRole("link", { name: post.title })).toHaveAttribute("href", "/community/p1");
    expect(screen.getByText("Priya S.", { exact: false })).toBeInTheDocument();
    // Markdown is stripped in the excerpt, never rendered as HTML.
    expect(screen.getByText(/How should I explain it\?/)).toBeInTheDocument();

    const button = screen.getByRole("button", { name: /Upvote How do I explain a career gap\?/ });
    expect(button).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(button);
    await waitFor(() => expect(screen.getByRole("button", { name: /Upvote How do I explain/ })).toHaveAttribute("aria-pressed", "true"));
    expect(screen.getByRole("button", { name: /Upvote How do I explain/ })).toHaveAccessibleName(/3 votes/);
    expect(calls.some((c) => c.method === "POST" && c.url.endsWith("/community/posts/p1/upvote"))).toBe(true);

    await userEvent.click(screen.getByRole("button", { name: /Upvote How do I explain/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: /Upvote How do I explain/ })).toHaveAttribute("aria-pressed", "false"));
    expect(screen.getByRole("button", { name: /Upvote How do I explain/ })).toHaveAccessibleName(/2 votes/);
  });

  it("filters by tag with pressed chips", async () => {
    const calls = mockApi();
    renderWithProviders(
      <ToastProvider>
        <Community />
      </ToastProvider>,
    );
    await screen.findByRole("link", { name: post.title });
    const chip = screen.getByRole("button", { name: "Salary" });
    await userEvent.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(calls.some((c) => c.url.includes("tag=salary"))).toBe(true));
  });
});
