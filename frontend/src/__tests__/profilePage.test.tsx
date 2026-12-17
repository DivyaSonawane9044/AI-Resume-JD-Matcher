import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProfilePage from "../pages/Profile";
import { ToastProvider } from "../components/ui/ToastProvider";
import { renderWithProviders } from "./renderWithProviders";
import type { Completeness, Profile } from "../types/profile";

function makeProfile(overrides: { professional?: Partial<Profile["professional"]>; preferences?: Partial<Profile["preferences"]> } = {}): Profile {
  return {
    id: "p1",
    personal: {
      fullName: "Asha Rao",
      email: "asha@test.dev",
      phone: "",
      photo: null,
      city: "Pune",
      preferredLocations: ["Remote"],
      linkedinUrl: "https://linkedin.com/in/asha",
      githubUrl: "",
      portfolioUrl: "",
      dribbbleUrl: "https://dribbble.com/asha",
      behanceUrl: "",
      otherUrl: "",
    },
    professional: {
      currentTitle: "Frontend Developer",
      employmentStatus: "employed",
      industry: "",
      jobCategory: "",
      totalExperienceYears: 3,
      currentCompany: "Acme",
      currentSalary: null,
      expectedSalary: null,
      noticePeriod: "",
      employmentTypes: [],
      ...overrides.professional,
    },
    preferences: {
      targetRoles: ["Frontend Engineer"],
      preferredIndustries: [],
      preferredCompanies: [],
      workModes: ["remote"],
      jobTypes: ["full_time"],
      salaryMin: null,
      salaryMax: null,
      salaryCurrency: "INR",
      salaryPeriod: "annual",
      willingToRelocate: true,
      jobSearchStatus: "open_to_offers",
      ...overrides.preferences,
    },
    education: [],
    certifications: [],
    skills: [{ name: "React", level: null }],
    experience: [],
    internships: [],
    projects: [],
    positions: [],
    awards: [],
    languages: [{ name: "English", proficiency: "fluent" }],
    achievements: [],
    onboarding: { completedSteps: [], currentStep: "personal", completedAt: null },
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
}

const completeness: Completeness = {
  score: 58,
  missing: [
    { field: "personal.phone", label: "Phone number", step: "personal", weight: 4 },
    { field: "education", label: "Education", step: "education", weight: 10 },
    { field: "certifications", label: "Certifications", step: "education", weight: 2 },
  ],
};

let calls: { url: string; method: string; body: unknown }[];
let resumes: { status: number; body: unknown };

function mockApi(profile: Profile) {
  calls = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
    if (url.includes("skill-suggestions")) return json({ suggestions: [] });
    if (url.endsWith("/api/resumes")) return json(resumes.body, resumes.status);
    return json({ profile, completeness });
  }) as typeof fetch;
}

const renderAt = (route = "/profile") =>
  renderWithProviders(
    <ToastProvider>
      <ProfilePage />
    </ToastProvider>,
    { route },
  );

beforeEach(() => {
  resumes = { status: 404, body: { error: { code: "NOT_FOUND", message: "Route not found" } } };
});
afterEach(() => vi.restoreAllMocks());

describe("profile page header", () => {
  it("shows headline, experience and status, with no private details when CTC and notice period aren't set", async () => {
    mockApi(makeProfile());
    renderAt();
    const header = await screen.findByTestId("profile-header");
    expect(within(header).getByRole("heading", { name: "Asha Rao" })).toBeInTheDocument();
    expect(within(header).getByText("Frontend Developer at Acme")).toBeInTheDocument();
    expect(within(header).getByText("3 years experience")).toBeInTheDocument();
    expect(within(header).getByText("Open to offers")).toBeInTheDocument();
    expect(within(header).getByRole("img", { name: "Profile 58% complete" })).toBeInTheDocument();
    expect(within(header).queryByText(/Current CTC/)).toBeNull();
    expect(within(header).queryByText(/Notice period/)).toBeNull();
    expect(within(header).queryByText("Only you can see this")).toBeNull();
    // We don't verify identity, so there is no "verified" mark
    expect(screen.queryByText(/verified/i)).toBeNull();
  });

  it("shows current CTC and notice period only when set, marked private", async () => {
    mockApi(makeProfile({ professional: { currentSalary: 1200000, noticePeriod: "30 days" } }));
    renderAt();
    const header = await screen.findByTestId("profile-header");
    expect(within(header).getByTestId("current-ctc")).toHaveTextContent("₹12,00,000 / year");
    expect(within(header).getByTestId("notice-period")).toHaveTextContent("30 days");
    expect(within(header).getByText("Only you can see this")).toBeInTheDocument();
  });

  it("asks whether to include salary before printing, and hides CTC in print unless ticked", async () => {
    const user = userEvent.setup();
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    mockApi(makeProfile({ professional: { currentSalary: 1200000 }, preferences: { salaryMin: 1500000, salaryMax: 1800000 } }));
    renderAt();
    const ctc = await screen.findByTestId("current-ctc");

    await user.click(screen.getByRole("button", { name: "Download PDF" }));
    let dialog = screen.getByRole("dialog", { name: "Download profile as PDF" });
    const toggle = within(dialog).getByRole("checkbox", { name: "Include salary details" });
    expect(toggle).not.toBeChecked();
    expect(toggle).toHaveFocus();
    await user.click(within(dialog).getByRole("button", { name: "Print / Save PDF" }));

    expect(print).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(ctc).toHaveClass("print:hidden");
    expect(screen.getByTestId("expected-ctc")).toHaveClass("print:hidden");

    await user.click(screen.getByRole("button", { name: "Download PDF" }));
    dialog = screen.getByRole("dialog", { name: "Download profile as PDF" });
    await user.click(within(dialog).getByRole("checkbox", { name: "Include salary details" }));
    await user.click(within(dialog).getByRole("button", { name: "Print / Save PDF" }));
    expect(print).toHaveBeenCalledTimes(2);
    expect(ctc).not.toHaveClass("print:hidden");
    expect(screen.getByTestId("expected-ctc")).not.toHaveClass("print:hidden");

    // Escape closes without printing
    await user.click(screen.getByRole("button", { name: "Download PDF" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(print).toHaveBeenCalledTimes(2);
  });
});

describe("profile sections and completeness", () => {
  it("shows the real +X% per missing field and links straight to that field's editor", async () => {
    const user = userEvent.setup();
    mockApi(makeProfile());
    renderAt();

    const phone = await screen.findByRole("link", { name: /Phone number\s*\+4%/ });
    expect(phone).toHaveAttribute("href", "/profile?tab=profile&edit=personal&field=personal.phone");
    expect(screen.getByRole("link", { name: /Education\s*\+10%/ })).toHaveAttribute("href", "/profile?tab=profile&edit=education&field=education");
    expect(screen.getByText("up to +12%")).toBeInTheDocument(); // education section total

    await user.click(phone);
    expect(await screen.findByRole("heading", { name: "Edit: About you" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Phone")).toHaveFocus());
  });

  it("edits a section in place and saves it", async () => {
    const user = userEvent.setup();
    mockApi(makeProfile());
    renderAt();

    expect(await screen.findByText("English")).toBeInTheDocument(); // languages shown in Skills & languages
    expect(screen.getByRole("link", { name: /Dribbble/ })).toHaveAttribute("href", "https://dribbble.com/asha");

    await user.click(screen.getByRole("button", { name: "Edit Skills & languages" }));
    expect(await screen.findByRole("heading", { name: "Edit: Your skills" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save skills" }));
    expect(await screen.findByText("Skills saved")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({
      skills: [{ name: "React", level: null }],
      languages: [{ name: "English", proficiency: "fluent" }],
    });
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Edit: Your skills" })).toBeNull());
  });
});

describe("profile tabs", () => {
  it("switches to Resumes, syncs ?tab= and offers to create one when the resumes API isn't available", async () => {
    const user = userEvent.setup();
    mockApi(makeProfile());
    renderAt();

    await screen.findByTestId("profile-header");
    expect(screen.getByRole("tab", { name: "Profile" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Profile", "Resumes", "Scorecard", "Documents"]);

    await user.click(screen.getByRole("tab", { name: "Resumes" }));
    expect(screen.getByRole("tab", { name: "Resumes" })).toHaveAttribute("aria-selected", "true");
    const create = await screen.findByRole("link", { name: "Create your first resume" });
    expect(create).toHaveAttribute("href", "/resumes");
    expect(screen.queryByText(/couldn't load/i)).toBeNull();
    expect(screen.queryByTestId("profile-header")).toBeNull();
  });

  it("opens on ?tab=resumes and lists resumes with links", async () => {
    resumes = {
      status: 200,
      body: { resumes: [{ id: "r1", title: "Frontend CV", targetRole: "Frontend Engineer", updatedAt: "2026-12-10T00:00:00.000Z", atsScore: 82 }] },
    };
    mockApi(makeProfile());
    renderAt("/profile?tab=resumes");

    const link = await screen.findByRole("link", { name: /Frontend CV/ });
    expect(link).toHaveAttribute("href", "/resumes/r1");
    expect(within(link).getByText("ATS 82")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Resumes" })).toHaveAttribute("aria-selected", "true");
  });
});
