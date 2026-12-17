import { beforeEach, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Onboarding from "../pages/Onboarding";
import { ToastProvider } from "../components/ui/ToastProvider";
import { renderWithProviders } from "./renderWithProviders";
import type { Profile, ProfileUpdate } from "../types/profile";

function makeProfile(overrides: { professional?: Partial<Profile["professional"]>; onboarding?: Partial<Profile["onboarding"]> } = {}): Profile {
  return {
    id: "p1",
    personal: {
      fullName: "Asha Rao",
      email: "asha@test.dev",
      phone: "",
      photo: null,
      city: "",
      preferredLocations: [],
      linkedinUrl: "",
      githubUrl: "",
      portfolioUrl: "",
      dribbbleUrl: "",
      behanceUrl: "",
      otherUrl: "",
    },
    professional: {
      currentTitle: "",
      employmentStatus: null,
      industry: "",
      jobCategory: "",
      totalExperienceYears: null,
      currentCompany: "",
      currentSalary: null,
      expectedSalary: null,
      noticePeriod: "",
      employmentTypes: [],
      ...overrides.professional,
    },
    preferences: {
      targetRoles: [],
      preferredIndustries: [],
      preferredCompanies: [],
      workModes: [],
      jobTypes: [],
      salaryMin: null,
      salaryMax: null,
      salaryCurrency: "INR",
      salaryPeriod: "annual",
      willingToRelocate: false,
      jobSearchStatus: null,
    },
    education: [],
    certifications: [],
    skills: [],
    experience: [],
    internships: [],
    projects: [],
    positions: [],
    awards: [],
    languages: [],
    achievements: [],
    onboarding: { completedSteps: [], currentStep: "personal", completedAt: null, ...overrides.onboarding },
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
}

let profile: Profile;
let patches: ProfileUpdate[];

/** A tiny in-memory /api/profile, so the page talks to something that behaves like the server. */
function mockApi() {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
    if (url.includes("/profile/skill-suggestions")) return json({ suggestions: [] });
    if (url.endsWith("/api/profile") && init?.method === "PATCH") {
      const body = JSON.parse(String(init.body)) as ProfileUpdate;
      patches.push(body);
      const { onboarding, personal, professional, preferences, ...lists } = body;
      profile = {
        ...profile,
        ...lists,
        personal: { ...profile.personal, ...personal },
        professional: { ...profile.professional, ...professional },
        preferences: { ...profile.preferences, ...preferences },
        onboarding: {
          ...profile.onboarding,
          currentStep: onboarding?.currentStep ?? profile.onboarding.currentStep,
          completedSteps: onboarding?.completedStep ? [...profile.onboarding.completedSteps, onboarding.completedStep] : profile.onboarding.completedSteps,
        },
      };
      return json({ profile, completeness: { score: 10, missing: [] } });
    }
    if (url.endsWith("/api/profile")) return json({ profile, completeness: { score: 10, missing: [] } });
    return json({ error: { code: "NOT_FOUND", message: "nope" } }, 404);
  }) as typeof fetch;
}

const renderAt = (route: string) => renderWithProviders(<ToastProvider><Onboarding /></ToastProvider>, { route });

beforeEach(() => {
  patches = [];
  mockApi();
});

describe("onboarding wizard", () => {
  it("resumes at the step saved on the server", async () => {
    profile = makeProfile({ onboarding: { currentStep: "skills", completedSteps: ["personal", "professional", "preferences", "education"] } });
    renderAt("/onboarding");
    expect(await screen.findByRole("heading", { name: "Your skills" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Skills/, current: "step" })).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "5");
  });

  it("hides current company, salary and notice period for students, and shows them when employed", async () => {
    const user = userEvent.setup();
    profile = makeProfile({ professional: { employmentStatus: "student" } });
    renderAt("/onboarding?step=professional");

    await screen.findByRole("heading", { name: "Where you are now" });
    expect(screen.queryByLabelText("Current company")).toBeNull();
    expect(screen.queryByLabelText(/Current salary/)).toBeNull();
    expect(screen.queryByLabelText("Notice period")).toBeNull();
    expect(screen.getByLabelText("What are you studying?")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Employment status"), "employed");
    expect(await screen.findByLabelText("Current company")).toBeInTheDocument();
    expect(screen.getByLabelText(/Current salary/)).toBeInTheDocument();
    expect(screen.getByLabelText("Notice period")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Employment status"), "career_break");
    await waitFor(() => expect(screen.queryByLabelText("Current company")).toBeNull());
  });

  it("shows internships before experience for students and people with under a year of experience", async () => {
    profile = makeProfile({ professional: { employmentStatus: "student" } });
    const { unmount } = renderAt("/onboarding?step=experience");
    const order = async () =>
      within(await screen.findByTestId("work-history"))
        .getAllByRole("heading", { level: 3 })
        .map((h) => h.textContent);
    expect(await order()).toEqual(["Internships", "Work experience"]);
    unmount();

    profile = makeProfile({ professional: { employmentStatus: "employed", totalExperienceYears: 0.5 } });
    const second = renderAt("/onboarding?step=experience");
    expect(await order()).toEqual(["Internships", "Work experience"]);
    second.unmount();

    profile = makeProfile({ professional: { employmentStatus: "employed", totalExperienceYears: 4 } });
    renderAt("/onboarding?step=experience");
    expect(await order()).toEqual(["Work experience", "Internships"]);
  });

  it("shows inline errors and doesn't save an invalid step", async () => {
    const user = userEvent.setup();
    profile = makeProfile();
    renderAt("/onboarding");

    const name = await screen.findByLabelText("Full name");
    await user.clear(name);
    await user.type(screen.getByLabelText("LinkedIn"), "https://example.com/me");
    await user.click(screen.getByRole("button", { name: "Save & continue" }));

    expect(await screen.findByText("Please enter your name.")).toBeInTheDocument();
    expect(screen.getByText("Enter a link on linkedin.com.")).toBeInTheDocument();
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveFocus();
    expect(patches).toHaveLength(0);
  });

  it("saves the step with its progress, then moves on; Skip and Back don't save data", async () => {
    const user = userEvent.setup();
    profile = makeProfile({ professional: { employmentStatus: "student" }, onboarding: { currentStep: "professional" } });
    renderAt("/onboarding");

    await user.type(await screen.findByLabelText("What are you studying?"), "B.Tech CSE");
    await user.click(screen.getByRole("button", { name: "Save & continue" }));

    expect(await screen.findByRole("heading", { name: "What you're looking for" })).toBeInTheDocument();
    expect(patches[0]).toMatchObject({
      professional: { currentTitle: "B.Tech CSE", employmentStatus: "student" },
      onboarding: { completedStep: "professional", currentStep: "preferences" },
    });
    // Fields hidden for students aren't sent
    expect(patches[0]!.professional).not.toHaveProperty("currentCompany");

    await user.click(screen.getByRole("button", { name: "Skip for now" }));
    expect(await screen.findByRole("heading", { name: "Education & certifications" })).toBeInTheDocument();
    expect(patches[1]).toEqual({ onboarding: { currentStep: "education" } });

    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByRole("heading", { name: "What you're looking for" })).toBeInTheDocument();
    expect(patches).toHaveLength(2);
  });
});
