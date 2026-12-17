import { describe, expect, it } from "vitest";
import { groundSuggestion, strengthenBullet } from "../services/resume/suggest.js";
import { formatRange, renderResumeText } from "../services/resume/render.js";
import { blankSections, orderSections, section } from "../services/resume/build.js";
import { includesPhoto, photoForDocx } from "../services/resume/docx.js";
import { TEMPLATE_IDS, TEMPLATES } from "../services/resume/templates.js";
import { sectionsSchema } from "../schemas/resume.schema.js";
import { startsWithActionVerb } from "../services/ats.js";

describe("groundSuggestion", () => {
  const source = "Built REST APIs in Spring Boot handling 2 million requests a day. Java, PostgreSQL.";

  it("accepts numbers and skills from the source, and placeholders", () => {
    expect(groundSuggestion("Built Spring Boot APIs serving 2 million requests, cutting latency by [X%]", source)).toEqual({ needsReview: false, reviewNotes: [] });
  });

  it("flags invented numbers and skills", () => {
    const g = groundSuggestion("Cut costs by 45% by moving to Kubernetes", source);
    expect(g.needsReview).toBe(true);
    expect(g.reviewNotes.join(" ")).toMatch(/45/);
    expect(g.reviewNotes.join(" ")).toMatch(/Kubernetes/);
  });

  it("flags a suggested skill the source never mentions", () => {
    expect(groundSuggestion("Java", source, { isSkill: true }).needsReview).toBe(false);
    expect(groundSuggestion("Rust", source, { isSkill: true }).needsReview).toBe(true);
  });
});

describe("strengthenBullet (mock)", () => {
  it("replaces weak openers with action verbs and adds a metric placeholder only when there is no number", () => {
    expect(strengthenBullet("Responsible for code reviews.")).toBe("Owned code reviews, improving [metric] by [X%]");
    expect(strengthenBullet("Worked on a React dashboard", 1)).toBe("Developed a React dashboard, reducing [time/cost] by [X%]");
    expect(strengthenBullet("Helped with code reviews for the web team", 2)).toBe("Supported code reviews for the web team, used by [N] users");
    expect(strengthenBullet("Helped build the onboarding flow", 0)).toBe("Collaborated to build the onboarding flow, improving [metric] by [X%]");
    expect(strengthenBullet("Built a checkout used by 40,000 customers")).toBe("Built a checkout used by 40,000 customers");
    expect(strengthenBullet("the onboarding flow redesign")).toMatch(/^Delivered the onboarding flow redesign/);
    for (const b of ["Helped migrate the codebase", "Assisted with testing", "Participated in sprint planning", "In charge of hiring"])
      expect(startsWithActionVerb(strengthenBullet(b))).toBe(true);
  });
});

describe("rendering", () => {
  it("formats date ranges consistently", () => {
    expect(formatRange({ startDate: "2021-03", endDate: "", current: true })).toBe("Mar 2021 – Present");
    expect(formatRange({ startDate: "2019", endDate: "2021", current: false })).toBe("2019 – 2021");
    expect(formatRange({ startDate: "", endDate: "2020", current: false })).toBe("2020");
  });

  it("skips hidden and empty sections", () => {
    const sections = blankSections("ats-professional", { name: "Ana Diaz", email: "ana@example.com" });
    expect(renderResumeText({ sections })).toBe("Ana Diaz\nana@example.com");
  });

  it("orders sections by the template", () => {
    const s = [section("education"), section("header"), section("skills")];
    expect(orderSections(s, "fresher-graduate").map((x) => x.type)).toEqual(["header", "education", "skills"]);
    expect(orderSections(s, "experienced-professional").map((x) => x.type)).toEqual(["header", "skills", "education"]);
  });
});

describe("templates", () => {
  it("has 15 templates; ATS-safe single-column ones never show a photo", () => {
    expect(TEMPLATE_IDS).toHaveLength(15);
    expect(TEMPLATES["ats-professional"]).toMatchObject({ supportsPhoto: false, atsSafe: true });
    for (const id of TEMPLATE_IDS) expect(TEMPLATES[id].sectionOrder[0]).toBe("header");
  });

  it("includes the photo only for photo templates with show on and a PNG/JPEG photo", () => {
    const png = "data:image/png;base64,iVBORw0KGgo=";
    expect(includesPhoto({ templateId: "modern-corporate", photo: { show: true, shape: "circle" } }, png)).toBe(true);
    expect(includesPhoto({ templateId: "ats-professional", photo: { show: true, shape: "circle" } }, png)).toBe(false);
    expect(includesPhoto({ templateId: "modern-corporate", photo: { show: false, shape: "circle" } }, png)).toBe(false);
    expect(photoForDocx("data:image/webp;base64,UklGR")).toBeNull();
  });
});

describe("sections schema", () => {
  it("accepts the blank sections and rejects HTML anywhere", () => {
    const sections = blankSections("minimalist");
    expect(sectionsSchema.safeParse(sections).success).toBe(true);
    const bad = sections.map((s) => (s.type === "summary" ? { ...s, items: [{ id: "x", text: "Hi <img src=x onerror=alert(1)>" }] } : s));
    expect(sectionsSchema.safeParse(bad).success).toBe(false);
  });
});
