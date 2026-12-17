import { afterEach, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router";
import Jobs from "../pages/Jobs";
import { ToastProvider } from "../components/ui/ToastProvider";
import { activeFilterChips, jobFiltersToParams, parseJobFilters } from "../lib/jobsFilters";
import type { Job, JobFacets, JobListResponse } from "../types/jobs";
import { renderWithProviders } from "./renderWithProviders";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const noData = { score: null, weight: 0, reason: "n/a" };
const job: Job = {
  id: "j1",
  source: "greenhouse",
  sourceName: "Greenhouse",
  attribution: { name: "Acme careers (via Greenhouse)", url: "https://boards.greenhouse.io/acme/jobs/1" },
  originalUrl: "https://boards.greenhouse.io/acme/jobs/1",
  applyUrl: "https://boards.greenhouse.io/acme/jobs/1",
  company: { name: "Acme", domain: "acme.com", logoUrl: null },
  title: "Backend Engineer",
  location: "Pune, India",
  country: "India",
  city: "Pune",
  workMode: "remote",
  employmentType: "full_time",
  experienceMin: null,
  experienceMax: null,
  salary: { min: null, max: null, currency: null, period: null, disclosed: false },
  skills: ["Node.js"],
  category: "Backend",
  postedAt: new Date().toISOString(),
  deadline: null,
  fetchedAt: new Date().toISOString(),
  lastVerifiedAt: new Date().toISOString(),
  status: "active",
  duplicateOf: null,
  match: {
    overall: null,
    skills: { ...noData, weight: 40, matched: [], missing: ["Node.js"] },
    experience: noData,
    role: noData,
    location: noData,
    salary: noData,
    workMode: noData,
    jobType: noData,
    excluded: [],
    recommendation: "Not enough information to score this job.",
  },
  riskFlags: [],
};

const facets: JobFacets = {
  total: 1,
  country: [{ value: "India", count: 1 }],
  workMode: [{ value: "remote", count: 1 }],
  employmentType: [],
  category: [{ value: "Backend", count: 1 }],
  source: [{ value: "greenhouse", count: 1, label: "Greenhouse" }],
  currency: [],
  skills: [{ value: "Node.js", count: 1 }],
  withSalary: 0,
  withExperience: 0,
  sourcesHaveRun: true,
  lastRefreshedAt: new Date().toISOString(),
};

function listResponse(over: Partial<JobListResponse> = {}): JobListResponse {
  return {
    jobs: [job],
    page: 1,
    limit: 20,
    total: 1,
    totalPages: 1,
    sort: "latest",
    profile: { hasData: false, source: "none", skills: [], targetRoles: [], weights: { skills: 40, experience: 20, role: 10, location: 10, salary: 10, workMode: 5, jobType: 5 } },
    sourcesHaveRun: true,
    lastRefreshedAt: new Date().toISOString(),
    ...over,
  };
}

/** Fake API. Records every /api/jobs list request. */
function mockApi(list: () => JobListResponse = () => listResponse()) {
  const listCalls: URLSearchParams[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = new URL(String(input), "http://localhost");
    if (url.pathname === "/api/jobs/facets") return json(facets);
    if (url.pathname === "/api/jobs/searches") return json({ searches: [] });
    if (url.pathname === "/api/applications") return json({ error: { code: "NOT_FOUND", message: "Route not found" } }, 404);
    if (url.pathname === "/api/jobs") {
      listCalls.push(url.searchParams);
      return json(list());
    }
    return json({ error: { code: "NOT_FOUND", message: "x" } }, 404);
  }) as typeof fetch;
  return listCalls;
}

function LocationProbe() {
  const { search } = useLocation();
  return <output data-testid="search">{search}</output>;
}
const currentSearch = () => new URLSearchParams(screen.getByTestId("search").textContent ?? "");

function renderJobs(route: string) {
  return renderWithProviders(
    <ToastProvider>
      <Jobs />
      <LocationProbe />
    </ToastProvider>,
    { route },
  );
}

describe("job filters <-> URL", () => {
  it("parses and serialises filters, dropping invalid values", () => {
    const f = parseJobFilters(new URLSearchParams("workMode=remote&workMode=moon&category=Backend,QA&experience=3-5&salaryMin=abc&currency=inr&sort=salary&disclosedOnly=true"));
    expect(f).toEqual({ workMode: ["remote"], category: ["Backend", "QA"], experience: "3-5", currency: "INR", sort: "salary", disclosedOnly: true });
    expect(jobFiltersToParams(f, 2).toString()).toBe("workMode=remote&category=Backend&category=QA&experience=3-5&currency=INR&disclosedOnly=true&sort=salary&page=2");
    expect(parseJobFilters(jobFiltersToParams(f))).toEqual(f);
    expect(activeFilterChips(f).map((c) => c.label)).toEqual(["Remote", "Backend", "QA", "3–5 years", "Paid in INR", "Salary disclosed"]);
  });

  it("reads filters from the URL into the controls, chips and API request", async () => {
    const calls = mockApi();
    renderJobs("/jobs?workMode=remote&category=Backend&q=node");

    expect(await screen.findByRole("heading", { name: "Backend Engineer" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /Remote/ })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /Backend/ })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /Hybrid/ })).not.toBeChecked();
    const chips = screen.getByLabelText("Active filters");
    expect(within(chips).getByRole("button", { name: "Remove filter Remote" })).toBeInTheDocument();
    expect(within(chips).getByRole("button", { name: "Remove filter “node”" })).toBeInTheDocument();

    const last = calls.at(-1)!;
    expect(last.getAll("workMode")).toEqual(["remote"]);
    expect(last.get("category")).toBe("Backend");
    expect(last.get("q")).toBe("node");
  });

  it("writes changes back to the URL and resets to page 1", async () => {
    const calls = mockApi();
    const user = userEvent.setup();
    renderJobs("/jobs?workMode=remote&page=3");
    await screen.findByRole("heading", { name: "Backend Engineer" });

    await user.click(screen.getByRole("checkbox", { name: /Hybrid/ }));
    await waitFor(() => expect(currentSearch().getAll("workMode")).toEqual(["remote", "hybrid"]));
    expect(currentSearch().get("page")).toBeNull();
    await waitFor(() => expect(calls.at(-1)!.getAll("workMode")).toEqual(["remote", "hybrid"]));

    await user.selectOptions(screen.getByLabelText("Sort"), "latest");
    await waitFor(() => expect(currentSearch().get("sort")).toBe("latest"));

    await user.click(screen.getByRole("radio", { name: "3–5 years" }));
    await waitFor(() => expect(currentSearch().get("experience")).toBe("3-5"));

    await user.click(screen.getByRole("button", { name: "Remove filter Remote" }));
    await waitFor(() => expect(currentSearch().getAll("workMode")).toEqual(["hybrid"]));

    await user.click(screen.getByRole("button", { name: "Clear all" }));
    await waitFor(() => expect(currentSearch().toString()).toBe("sort=latest")); // sort is kept, filters go
  });

  it("commits the keyword box on Enter", async () => {
    mockApi();
    const user = userEvent.setup();
    renderJobs("/jobs");
    await screen.findByRole("heading", { name: "Backend Engineer" });
    await user.type(screen.getByLabelText("Keywords"), "react developer{Enter}");
    await waitFor(() => expect(currentSearch().get("q")).toBe("react developer"));
  });

  it("says honestly when no source has run yet (no made-up listings)", async () => {
    mockApi(() => listResponse({ jobs: [], total: 0, sourcesHaveRun: false, lastRefreshedAt: null }));
    renderJobs("/jobs");
    expect(await screen.findByRole("heading", { name: "No jobs fetched yet" })).toBeInTheDocument();
    expect(screen.getByText(/never show made-up listings/)).toBeInTheDocument();
  });

  it("shows a toast when saving fails because the tracker isn't available", async () => {
    mockApi();
    const user = userEvent.setup();
    renderJobs("/jobs");
    await user.click(await screen.findByRole("button", { name: "Save Backend Engineer at Acme" }));
    expect(await screen.findByText(/Saving jobs isn't available yet/)).toBeInTheDocument();
  });
});
