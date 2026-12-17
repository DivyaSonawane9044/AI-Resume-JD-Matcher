import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import PublicPortfolio from "../../pages/career/PublicPortfolio";
import { WeeklyEmailToggle } from "../../components/career/WeeklyEmailToggle";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { previewView } from "../../lib/career/portfolio";
import { renderWithProviders } from "../renderWithProviders";
import type { PortfolioView } from "../../types/career/portfolio";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  document.title = "";
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const portfolio: PortfolioView = {
  slug: "asha-rao",
  accent: "emerald",
  name: "Asha Rao",
  headline: "Frontend Developer",
  about: "I build fast, accessible web apps.",
  photo: null,
  location: "Bengaluru",
  skills: [
    { name: "React", level: "advanced" },
    { name: "TypeScript", level: null },
  ],
  experience: [{ kind: "job", title: "Frontend Developer", company: "BrightCart", location: "Remote", startDate: "2023-01", endDate: null, current: true, bullets: ["Built the checkout"] }],
  projects: [{ name: "ShopLens", description: "Price tracker", tech: ["React"], url: "https://shoplens.dev" }],
  links: [{ label: "GitHub", url: "https://github.com/asha" }],
};

function mockApi(handler: (url: string) => Response) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith("/auth/me")) return json({ error: { code: "UNAUTHORIZED", message: "x" } }, 401);
    return handler(url);
  });
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

const renderAt = (slug: string) =>
  renderWithProviders(
    <Routes>
      <Route path="/p/:slug" element={<PublicPortfolio />} />
    </Routes>,
    { route: `/p/${slug}` },
  );

describe("PublicPortfolio page", () => {
  it("renders a published portfolio from the public API and sets the title", async () => {
    const fetchMock = mockApi((url) => (url.endsWith("/public/portfolio/asha-rao") ? json({ portfolio }) : json({}, 404)));
    renderAt("asha-rao");

    expect(await screen.findByRole("heading", { level: 1, name: "Asha Rao" })).toBeInTheDocument();
    expect(screen.getByText("Frontend Developer", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByText("I build fast, accessible web apps.")).toBeInTheDocument();
    expect(screen.getByText("Bengaluru")).toBeInTheDocument();

    const skills = screen.getByRole("region", { name: "Skills" });
    expect(within(skills).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["React", "TypeScript"]);
    expect(within(screen.getByRole("region", { name: "Experience" })).getByText("Jan 2023 – Present")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Projects" })).getByRole("link", { name: /View project/ })).toHaveAttribute("href", "https://shoplens.dev");
    expect(screen.getByRole("link", { name: /GitHub/ })).toHaveAttribute("rel", "noopener noreferrer");

    // Hidden sections (education, email, phone) are absent from the data, so nothing renders for them.
    expect(screen.queryByRole("region", { name: "Education" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /@/ })).not.toBeInTheDocument();

    expect(screen.getByRole("link", { name: /Made with ResumeMatch AI/ })).toHaveAttribute("href", "/");
    expect(document.title).toBe("Asha Rao · Frontend Developer");
    expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith("/api/public/portfolio/asha-rao"))).toBe(true);
  });

  it("shows a friendly not-found state for unpublished or unknown links", async () => {
    mockApi(() => json({ error: { code: "NOT_FOUND", message: "nope" } }, 404));
    renderAt("nobody");
    expect(await screen.findByRole("heading", { name: "This portfolio isn't available" })).toBeInTheDocument();
    expect(document.title).toBe("Portfolio not found");
  });
});

describe("previewView", () => {
  it("drops hidden sections exactly like the server", () => {
    const source: PortfolioView = { ...portfolio, email: "asha@example.com", phone: "+91 98765 43210", education: [] };
    const sections = { photo: false, location: true, email: false, phone: false, experience: true, projects: false, education: true, skills: true, links: false };
    const view = previewView(source, { slug: "x-y-z", headline: "", about: " Hi ", accent: "violet", sections });
    expect(view.headline).toBe("Frontend Developer");
    expect(view.about).toBe("Hi");
    expect(view).not.toHaveProperty("email");
    expect(view).not.toHaveProperty("phone");
    expect(view).not.toHaveProperty("photo");
    expect(view).not.toHaveProperty("projects");
    expect(view).not.toHaveProperty("links");
    expect(view.skills).toHaveLength(2);
  });
});

describe("WeeklyEmailToggle", () => {
  it("turns the report on and explains when email isn't configured", async () => {
    let on = false;
    mockApi((url) => {
      if (url.endsWith("/notifications/test-weekly")) return json({ delivered: false, reason: "no_key", to: "asha@example.com" });
      if (url.endsWith("/notifications")) {
        return json({ prefs: { weeklyReportEmail: on, lastWeeklySentAt: null }, email: { configured: false, to: "asha@example.com", available: true } });
      }
      return json({}, 404);
    });
    renderWithProviders(
      <ToastProvider>
        <WeeklyEmailToggle />
      </ToastProvider>,
    );

    const toggle = await screen.findByRole("switch", { name: "Email me my weekly report" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(screen.getByText(/isn't set up on this server yet/)).toBeInTheDocument();

    on = true;
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "true");

    await userEvent.click(screen.getByRole("button", { name: "Send me a test" }));
    expect(await screen.findByText(/written to the server log instead of sent/)).toBeInTheDocument();
  });
});
