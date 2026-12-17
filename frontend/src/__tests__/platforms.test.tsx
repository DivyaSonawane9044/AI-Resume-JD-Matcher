import { afterEach, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider } from "../components/ui/ToastProvider";
import ApplyHub from "../pages/ApplyHub";
import { buildSearchLink, slugify } from "../components/platforms/platformLinks";
import { renderWithProviders } from "./renderWithProviders";
import type { Platform, PlatformsResponse } from "../types/network";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const platform = (over: Partial<Platform> & Pick<Platform, "id" | "name" | "search">): Platform => ({
  domain: "example.com",
  logoUrl: null,
  categories: ["job_board"],
  experienceLevels: ["fresher", "experienced"],
  regions: ["india"],
  locations: ["India"],
  description: "A real job site used for this test.",
  howToApply: ["Create an account.", "Search and apply."],
  searchUrl: over.search.homeUrl,
  usesRole: false,
  usesLocation: false,
  linkCheck: { status: "verified", checkedOn: "2026-12-16" },
  ...over,
});

const data: PlatformsResponse = {
  platforms: [
    platform({
      id: "linkedin",
      name: "LinkedIn Jobs",
      search: {
        url: "https://www.linkedin.com/jobs/search?keywords={role}&location={location}",
        urlNoLocation: "https://www.linkedin.com/jobs/search?keywords={role}",
        homeUrl: "https://www.linkedin.com/jobs/",
      },
    }),
    platform({
      id: "naukri",
      name: "Naukri",
      search: {
        url: "https://www.naukri.com/{roleSlug}-jobs-in-{locationSlug}?k={role}&l={location}",
        urlNoLocation: "https://www.naukri.com/{roleSlug}-jobs?k={role}",
        homeUrl: "https://www.naukri.com/",
      },
    }),
    platform({
      id: "upsc",
      name: "UPSC (Union Public Service Commission)",
      categories: ["government"],
      search: { url: "https://upsc.gov.in/recruitment/recruitment-advertisement", homeUrl: "https://upsc.gov.in/recruitment/recruitment-advertisement" },
    }),
  ],
  total: 3,
  query: { role: "Data Analyst", roleSource: "profile", location: "Pune", locationSource: "profile", profileRole: "Data Analyst", profileLocation: "Pune" },
  facets: {
    categories: [
      { id: "job_board", label: "Job boards" },
      { id: "government", label: "Government" },
    ],
    experienceLevels: [{ id: "fresher", label: "Freshers (0-1 yr)" }],
    regions: [{ id: "india", label: "India" }],
  },
};

type Call = { url: string; method: string; body?: unknown };
function mockApi(onPostApplication: () => Response = () => json({ application: { id: "a1" } }, 201)) {
  const calls: Call[] = [];
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    const call = { url, method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : undefined };
    calls.push(call);
    if (url === "/api/platforms") return json(data);
    if (url === "/api/applications" && call.method === "POST") return onPostApplication();
    return json({ error: { code: "NOT_FOUND", message: "x" } }, 404);
  }) as typeof fetch;
  return calls;
}

const renderHub = () =>
  renderWithProviders(
    <ToastProvider>
      <ApplyHub />
    </ToastProvider>,
  );

const linkTo = (name: RegExp) => screen.getByRole("link", { name });

describe("platform link helpers", () => {
  it("encodes query values and slugifies path values", () => {
    expect(slugify("C++ / Go Developer")).toBe("c-go-developer");
    const naukri = data.platforms[1]!.search;
    expect(buildSearchLink(naukri, "C++ & Go", "New Delhi").url).toBe("https://www.naukri.com/c-go-jobs-in-new-delhi?k=C%2B%2B%20%26%20Go&l=New%20Delhi");
    expect(buildSearchLink(naukri, "", "Pune").url).toBe("https://www.naukri.com/");
  });
});

describe("<ApplyHub />", () => {
  it("prefills links from the profile and rebuilds every link as the role and location change", async () => {
    mockApi();
    renderHub();

    const li = await screen.findByRole("link", { name: /Search jobs on LinkedIn Jobs/ });
    expect(li).toHaveAttribute("href", "https://www.linkedin.com/jobs/search?keywords=Data%20Analyst&location=Pune");
    expect(li).toHaveAttribute("target", "_blank");
    expect(li).toHaveAttribute("rel", "noopener noreferrer");
    expect(linkTo(/Search jobs on Naukri/)).toHaveAttribute("href", "https://www.naukri.com/data-analyst-jobs-in-pune?k=Data%20Analyst&l=Pune");
    expect(screen.getByText(/We don't apply for you or connect to these sites\. Links open the platform's own search\./)).toBeInTheDocument();

    const role = screen.getByLabelText("Role");
    await userEvent.clear(role);
    await userEvent.type(role, "C++ Dev & QA");
    expect(linkTo(/Search jobs on LinkedIn Jobs/)).toHaveAttribute("href", "https://www.linkedin.com/jobs/search?keywords=C%2B%2B%20Dev%20%26%20QA&location=Pune");
    expect(linkTo(/Search jobs on Naukri/)).toHaveAttribute("href", "https://www.naukri.com/c-dev-qa-jobs-in-pune?k=C%2B%2B%20Dev%20%26%20QA&l=Pune");

    await userEvent.clear(screen.getByLabelText("Location"));
    expect(linkTo(/Search jobs on Naukri/)).toHaveAttribute("href", "https://www.naukri.com/c-dev-qa-jobs?k=C%2B%2B%20Dev%20%26%20QA");
    // Government recruitment pages don't take a search: unchanged.
    expect(linkTo(/Search jobs on UPSC/)).toHaveAttribute("href", "https://upsc.gov.in/recruitment/recruitment-advertisement");

    await userEvent.click(screen.getByRole("button", { name: "Use my profile" }));
    expect(linkTo(/Search jobs on LinkedIn Jobs/)).toHaveAttribute("href", "https://www.linkedin.com/jobs/search?keywords=Data%20Analyst&location=Pune");
  });

  it("filters with chips and search, and expands how-to-apply", async () => {
    mockApi();
    renderHub();
    await screen.findByRole("link", { name: /Search jobs on LinkedIn Jobs/ });

    await userEvent.click(screen.getByRole("button", { name: "Government" }));
    expect(screen.getByRole("button", { name: "Government" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("link", { name: /LinkedIn/ })).not.toBeInTheDocument();
    expect(screen.getByText("1 of 3 platforms")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Government" }));
    await userEvent.type(screen.getByLabelText("Search platforms"), "naukri");
    expect(screen.getByText("1 of 3 platforms")).toBeInTheDocument();

    const howTo = screen.getByRole("button", { name: "How to apply" });
    expect(howTo).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(howTo);
    expect(screen.getByText("Create an account.")).toBeInTheDocument();
  });

  it("logs an application made elsewhere to the tracker", async () => {
    const calls = mockApi();
    renderHub();
    await screen.findByRole("link", { name: /Search jobs on LinkedIn Jobs/ });

    await userEvent.click(screen.getByRole("button", { name: /Log an application made on Naukri/ }));
    const dialog = screen.getByRole("dialog", { name: "Log an application" });
    expect(within(dialog).getByLabelText("Job title")).toHaveValue("Data Analyst");
    expect(within(dialog).getByLabelText("Where you applied")).toHaveValue("Naukri");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save to tracker" }));
    expect(within(dialog).getByText("Enter the company.")).toBeInTheDocument();

    await userEvent.type(within(dialog).getByLabelText("Company"), "Globex");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save to tracker" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/applications" && c.method === "POST")).toBe(true));
    expect(calls.find((c) => c.url === "/api/applications")!.body).toMatchObject({ title: "Data Analyst", company: "Globex", platform: "Naukri" });
    expect(await screen.findByText(/Logged: Data Analyst at Globex/)).toBeInTheDocument();
  });

  it("shows a toast when logging fails", async () => {
    mockApi(() => json({ error: { code: "INTERNAL_ERROR", message: "The tracker is down." } }, 500));
    renderHub();
    await userEvent.click(await screen.findByRole("button", { name: "Log an application" }));
    const dialog = screen.getByRole("dialog", { name: "Log an application" });
    await userEvent.type(within(dialog).getByLabelText("Company"), "Initech");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save to tracker" }));
    expect(await screen.findByText("The tracker is down.")).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Log an application" })).toBeInTheDocument(); // stays open to retry
  });
});
