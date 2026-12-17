import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { AuthedLayout } from "../components/layout/AuthedLayout";
import { SIDEBAR_COLLAPSED_KEY } from "../components/layout/useSidebar";
import { renderWithProviders } from "./renderWithProviders";
import { mockMatchMedia } from "./matchMedia";

const user = { id: "u1", name: "Divya Test", email: "d@example.com", theme: null, isDemo: false, createdAt: "2026-01-01T00:00:00Z" };

function mockLoggedIn() {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    const body = url.includes("/auth/me") ? { user } : url.includes("/health") ? { status: "ok", aiMode: "mock" } : {};
    return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
}

function renderLayout(route: string) {
  return renderWithProviders(
    <Routes>
      <Route element={<AuthedLayout />}>
        <Route path="*" element={<p>page body</p>} />
      </Route>
    </Routes>,
    { route },
  );
}

const sidebar = () => screen.getByRole("complementary", { name: "Sidebar" });

let restore: (() => void) | undefined;
beforeEach(mockLoggedIn);
afterEach(() => restore?.());

describe("authed sidebar (desktop)", () => {
  beforeEach(() => {
    restore = mockMatchMedia((q) => q.includes("min-width: 1024px"));
  });

  it("marks the current page with aria-current, including nested result pages", () => {
    renderLayout("/analysis/abc123");
    const nav = within(sidebar());
    expect(nav.getByRole("link", { name: "Analysis history" })).toHaveAttribute("aria-current", "page");
    expect(nav.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
    expect(screen.getByTestId("page-title")).toHaveTextContent("Analysis");
  });

  it("collapses to icons, keeps accessible names, and remembers the choice", async () => {
    const { unmount } = renderLayout("/dashboard");
    expect(sidebar()).not.toHaveAttribute("data-rail");

    await userEvent.click(within(sidebar()).getByRole("button", { name: "Collapse sidebar" }));

    expect(sidebar()).toHaveAttribute("data-rail", "true");
    expect(localStorage.getItem(SIDEBAR_COLLAPSED_KEY)).toBe("1");
    expect(within(sidebar()).getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
    expect(within(sidebar()).getByRole("button", { name: "Expand sidebar" })).toHaveAttribute("aria-pressed", "true");

    unmount();
    renderLayout("/dashboard");
    expect(sidebar()).toHaveAttribute("data-rail", "true");
  });

  it("collapses and expands a nav group", async () => {
    renderLayout("/dashboard");
    const toggle = within(sidebar()).getByRole("button", { name: "Resume" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(within(sidebar()).queryByRole("link", { name: "ATS Score Checker" })).not.toBeInTheDocument());

    await userEvent.click(toggle);
    expect(within(sidebar()).getByRole("link", { name: "ATS Score Checker" })).toBeInTheDocument();
  });
});

describe("authed sidebar (tablet)", () => {
  it("is an icon rail with no collapse toggle", () => {
    restore = mockMatchMedia(() => false);
    renderLayout("/history");
    expect(sidebar()).toHaveAttribute("data-rail", "true");
    expect(within(sidebar()).queryByRole("button", { name: /collapse sidebar/i })).not.toBeInTheDocument();
    expect(within(sidebar()).getByRole("link", { name: "Analysis history" })).toHaveAttribute("aria-current", "page");
  });
});

describe("mobile drawer", () => {
  beforeEach(() => {
    restore = mockMatchMedia(() => false);
  });

  it("opens as a modal dialog, traps focus, closes on Escape and returns focus", async () => {
    renderLayout("/dashboard");
    const opener = screen.getByRole("button", { name: "Open menu" });
    await userEvent.click(opener);

    const dialog = screen.getByRole("dialog", { name: "Navigation menu" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(opener).toHaveAttribute("aria-expanded", "true");
    const close = within(dialog).getByRole("button", { name: "Close menu" });
    expect(close).toHaveFocus();

    // Shift+Tab from the first control wraps to the last one inside the drawer.
    await userEvent.tab({ shift: true });
    expect(dialog).toContainElement(document.activeElement as HTMLElement);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(opener).toHaveFocus();
  });

  it("closes when a link is followed or the overlay is clicked", async () => {
    renderLayout("/dashboard");
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("link", { name: "Settings" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByTestId("page-title")).toHaveTextContent("Settings");

    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    await userEvent.click(screen.getByTestId("drawer-overlay"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
