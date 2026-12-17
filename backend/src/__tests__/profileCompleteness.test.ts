import { describe, expect, it } from "vitest";
import { COMPLETENESS_TOTAL_WEIGHT, COMPLETENESS_WEIGHTS, computeCompleteness, type CompletenessInput } from "../services/profile.service.js";
import { groundProfileSuggestions, parseAwards, parseDateRange, parseLanguages, parsePositions } from "../services/profileImport.js";
import { mockProfileFromResume } from "../services/mockAi.service.js";
import { aiProfileSchema } from "../schemas/profile.schema.js";

const entry = { title: "Engineer", company: "Acme", location: "", startDate: "2022-01", endDate: null, current: true, bullets: [] };

function empty(): CompletenessInput {
  return {
    personal: { fullName: "", email: "", phone: "", photo: null, city: "", preferredLocations: [], linkedinUrl: "", githubUrl: "", portfolioUrl: "", dribbbleUrl: "", behanceUrl: "", otherUrl: "" },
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
    languages: [],
    experience: [],
    internships: [],
    projects: [],
    positions: [],
    awards: [],
    achievements: [],
  };
}

function full(): CompletenessInput {
  const p = empty();
  Object.assign(p.personal, {
    fullName: "A",
    phone: "+91 98765 43210",
    city: "Pune",
    photo: "data:image/png;base64,AA",
    linkedinUrl: "https://linkedin.com/in/a",
    preferredLocations: ["Pune"],
  });
  Object.assign(p.professional, { currentTitle: "Dev", employmentStatus: "employed", industry: "IT", totalExperienceYears: 3 });
  Object.assign(p.preferences, { targetRoles: ["Dev"], workModes: ["remote"], jobTypes: ["full_time"], salaryMax: 10, jobSearchStatus: "open_to_offers" });
  p.education = [{ qualification: "B.E.", institution: "U", graduationYear: 2020, grade: "" }];
  p.certifications = [{ name: "AWS", issuer: "", year: null, url: "" }];
  p.skills = ["a", "b", "c", "d", "e"].map((name) => ({ name, level: null }));
  p.experience = [entry];
  p.projects = [{ name: "P", description: "", tech: [], url: "" }];
  p.achievements = ["Won"];
  p.languages = [{ name: "English", proficiency: "fluent" }];
  p.positions = [{ title: "Lead", organisation: "Club", startDate: "", endDate: null, description: "" }];
  p.awards = [{ title: "Best intern", issuer: "", year: 2023, description: "" }];
  return p;
}

describe("computeCompleteness", () => {
  it("weights add up to 100, so each weight is the \"+X%\" it adds", () => {
    expect(COMPLETENESS_TOTAL_WEIGHT).toBe(100);
    expect(COMPLETENESS_WEIGHTS.reduce((s, w) => s + w.weight, 0)).toBe(100);
    expect(COMPLETENESS_WEIGHTS.find((w) => w.field === "languages")).toMatchObject({ step: "skills", weight: 4 });
  });

  it("reports each missing item's weight, and completing it raises the score by exactly that", () => {
    const p = full();
    p.languages = [];
    const before = computeCompleteness(p);
    expect(before.missing).toEqual([{ field: "languages", label: "Languages you speak", step: "skills", weight: 4 }]);
    expect(before.score).toBe(96);

    const q = full();
    q.preferences.jobSearchStatus = null;
    q.awards = [];
    q.positions = [];
    const r = computeCompleteness(q);
    expect(r.missing.map((m) => [m.field, m.weight])).toEqual([
      ["preferences.jobSearchStatus", 2],
      ["positions", 1],
      ["awards", 1],
    ]);
    expect(r.score + r.missing.reduce((s, m) => s + m.weight, 0)).toBe(100);
  });

  it("treats the new sections as missing on profiles saved before they existed", () => {
    const legacy = full() as Partial<CompletenessInput>;
    delete legacy.languages;
    delete legacy.positions;
    delete legacy.awards;
    expect(computeCompleteness(legacy as CompletenessInput).missing.map((m) => m.field)).toEqual(["languages", "positions", "awards"]);
  });

  it("is 0 for an empty profile and lists every item in wizard order", () => {
    const { score, missing } = computeCompleteness(empty());
    expect(score).toBe(0);
    expect(missing).toHaveLength(24);
    const steps = missing.map((m) => m.step);
    expect(steps.indexOf("personal")).toBe(0);
    expect(steps.lastIndexOf("personal")).toBeLessThan(steps.indexOf("professional"));
    expect(steps.at(-1)).toBe("experience");
    expect(missing[0]).toEqual({ field: "personal.fullName", label: "Full name", step: "personal", weight: 6 }); // biggest weight first
  });

  it("is 100 with nothing missing for a complete profile", () => {
    expect(computeCompleteness(full())).toEqual({ score: 100, missing: [] });
  });

  it("gives partial credit for skills up to five", () => {
    const p = full();
    p.skills = p.skills.slice(0, 2);
    const { score, missing } = computeCompleteness(p);
    expect(score).toBe(Math.round(100 - 14 * (3 / 5))); // 91.6 → 92
    expect(missing).toEqual([{ field: "skills", label: "At least 5 skills", step: "skills", weight: 8 }]); // 8.4 points left
  });

  it("lets early-career users count projects as work history, but not experienced users", () => {
    const student = full();
    student.experience = [];
    student.professional.employmentStatus = "student";
    student.professional.totalExperienceYears = 0;
    expect(computeCompleteness(student).missing.map((m) => m.field)).not.toContain("experience");

    const senior = full();
    senior.experience = [];
    expect(computeCompleteness(senior).missing.map((m) => m.field)).toContain("experience");

    const intern = full();
    intern.experience = [];
    intern.internships = [entry];
    expect(computeCompleteness(intern).score).toBe(100);
  });

  it("is pure: does not modify its input", () => {
    const p = full();
    const copy = structuredClone(p);
    computeCompleteness(p);
    expect(p).toEqual(copy);
  });
});

describe("profile import helpers", () => {
  it("parses common date ranges", () => {
    expect(parseDateRange("Engineer, Acme — Jan 2021 – Mar 2023")).toMatchObject({ startDate: "2021-01", endDate: "2023-03", current: false, rest: "Engineer, Acme" });
    expect(parseDateRange("Acme | 03/2020 - Present")).toMatchObject({ startDate: "2020-03", endDate: "", current: true, rest: "Acme" });
  });

  it("parses positions of responsibility, awards and languages", () => {
    expect(parsePositions(["General Secretary, Coding Club — 2020 to 2021", "- Ran weekly workshops for 60 students", "- Organised a hackathon"])).toEqual([
      {
        title: "General Secretary",
        organisation: "Coding Club",
        startDate: "2020",
        endDate: "2021",
        description: "Ran weekly workshops for 60 students Organised a hackathon",
      },
    ]);
    expect(parseAwards(["- Best Paper Award, IEEE (2022)"])).toEqual([{ title: "Best Paper Award", issuer: "IEEE", year: 2022, description: "" }]);
    expect(parseLanguages(["English (Fluent), Hindi - Native, Marathi"])).toEqual([
      { name: "English", proficiency: "fluent" },
      { name: "Hindi", proficiency: "native" },
      { name: "Marathi", proficiency: null },
    ]);
  });

  it("maps the new resume sections in the offline import", () => {
    const resume = [
      "Neha Kulkarni",
      "neha@x.dev · dribbble.com/nehak · behance.net/nehak",
      "EXPERIENCE",
      "Designer, Studio Nine — 2022 to present",
      "- Designed onboarding flows",
      "POSITIONS OF RESPONSIBILITY",
      "Design Lead, College Fest — 2020 to 2021",
      "AWARDS",
      "- Red Dot Design Award (2023)",
      "ACHIEVEMENTS",
      "- Redesigned the college website",
      "LANGUAGES",
      "English (Fluent), Marathi (Native)",
    ].join("\n");
    const p = mockProfileFromResume(resume);
    expect(p.personal).toMatchObject({ dribbbleUrl: "https://dribbble.com/nehak", behanceUrl: "https://behance.net/nehak" });
    expect(p.positions).toEqual([{ title: "Design Lead", organisation: "College Fest", startDate: "2020", endDate: "2021", description: "" }]);
    expect(p.awards).toEqual([{ title: "Red Dot Design Award", issuer: "", year: 2023, description: "" }]);
    expect(p.achievements).toEqual(["Redesigned the college website"]);
    expect(p.languages).toEqual([
      { name: "English", proficiency: "fluent" },
      { name: "Marathi", proficiency: "native" },
    ]);
  });

  it("drops AI suggestions the resume doesn't contain", () => {
    const resume = "Jane Doe\njane@x.dev · +1 555 123 4567 · github.com/jane\nSkills: React, SQL";
    const ai = aiProfileSchema.parse({
      personal: {
        fullName: "Jane Doe",
        email: "jane@other.dev",
        phone: "+1 555 123 4567",
        city: "",
        linkedinUrl: "https://linkedin.com/in/jane",
        githubUrl: "https://github.com/jane",
        portfolioUrl: "not a url",
      },
      skills: ["React", "SQL", "Kubernetes"],
      languages: [{ name: "Spanish", proficiency: "fluent" }],
    });
    const out = groundProfileSuggestions(ai, resume);
    expect(out.personal).toMatchObject({ fullName: "Jane Doe", email: "", phone: "+1 555 123 4567", linkedinUrl: "", githubUrl: "https://github.com/jane", portfolioUrl: "" });
    expect(out.skills).toEqual(["React", "SQL"]);
    expect(out.languages).toEqual([]);
  });
});
