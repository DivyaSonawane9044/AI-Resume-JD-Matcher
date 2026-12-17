import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PortfolioEditor from "../../pages/career/PortfolioEditor";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { renderWithProviders } from "../renderWithProviders";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const settings = {
  id: "p1",
  slug: "asha-rao",
  published: false,
  publishedAt: null,
  headline: "",
  about: "",
  accent: "violet",
  sections: { photo: true, location: true, email: false, phone: false, experience: true, projects: true, education: true, skills: true, links: true },
  publicPath: "/p/asha-rao",
  createdAt: "2026-12-01",
  updatedAt: "2026-12-01",
};
const source = { slug: "asha-rao", accent: "violet", name: "Asha Rao", headline: "Frontend Developer", about: "", photo: null, email: "asha@example.com", skills: [{ name: "React", level: null }] };

describe("PortfolioEditor", () => {
  it("previews toggles live and saves only what changed", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/portfolio") && init?.method === "PATCH") {
        const patch = JSON.parse(String(init.body));
        return json({ portfolio: { ...settings, sections: { ...settings.sections, ...patch.sections } }, source });
      }
      if (url.endsWith("/portfolio")) return json({ portfolio: settings, source });
      return json({ error: { code: "NOT_FOUND", message: "x" } }, 404);
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    renderWithProviders(
      <ToastProvider>
        <PortfolioEditor />
      </ToastProvider>,
    );

    const preview = await screen.findByRole("region", { name: "Live preview" });
    expect(within(preview).getByRole("heading", { name: "Asha Rao" })).toBeInTheDocument();
    expect(within(preview).queryByText("asha@example.com")).not.toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Publish my portfolio" })).toHaveAttribute("aria-checked", "false");

    await userEvent.click(screen.getByRole("switch", { name: /Email address/ }));
    expect(within(preview).getByText("asha@example.com")).toBeInTheDocument();
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(screen.getByText("All changes saved")).toBeInTheDocument());
    const call = fetchMock.mock.calls.find(([, i]) => i?.method === "PATCH");
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ sections: { email: true } });
  });
});
