import { describe, expect, it } from "vitest";
import {
  bulletLines,
  checkActionVerbs,
  checkDateFormat,
  checkEmail,
  checkLayout,
  checkLength,
  checkLinkedIn,
  checkPhone,
  checkSections,
  countWords,
  findDateFormats,
  findPhone,
  runAtsChecks,
  startsWithActionVerb,
  summarise,
} from "../services/ats.js";
import { SAMPLE_RESUME } from "../data/samples.js";

const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");

describe("ATS: email", () => {
  it("passes with an email", () => {
    expect(checkEmail("Jane Doe · jane.doe@example.com")).toMatchObject({ status: "pass", reason: expect.stringContaining("jane.doe@example.com") });
  });
  it("fails without one", () => {
    const c = checkEmail("Jane Doe · Pune");
    expect(c.status).toBe("fail");
    expect(c.fix).toMatch(/email/i);
  });
  it("does not treat an @handle as an email", () => {
    expect(checkEmail("Twitter @janedoe").status).toBe("fail");
  });
});

describe("ATS: phone", () => {
  it.each(["+91 98765 43210", "(555) 123-4567", "555.123.4567", "+44 20 7946 0958"])("finds %s", (p) => {
    expect(findPhone(`Jane · ${p} · jane@x.com`)).not.toBeNull();
    expect(checkPhone(`Jane · ${p}`).status).toBe("pass");
  });
  it("ignores year ranges and short numbers", () => {
    expect(findPhone("Engineer, Acme — 2019 - 2021\nScore 98")).toBeNull();
  });
  it("warns when missing", () => {
    expect(checkPhone("Jane · jane@x.com").status).toBe("warn");
  });
});

describe("ATS: LinkedIn", () => {
  it("passes with a profile URL", () => {
    expect(checkLinkedIn("https://www.linkedin.com/in/jane-doe").status).toBe("pass");
    expect(checkLinkedIn("linkedin.com/in/jane_doe").status).toBe("pass");
  });
  it("warns, with a specific reason, when only the word LinkedIn appears (icon link)", () => {
    const c = checkLinkedIn("Jane · LinkedIn · GitHub");
    expect(c.status).toBe("warn");
    expect(c.reason).toMatch(/icon/i);
  });
  it("warns when absent", () => {
    expect(checkLinkedIn("Jane · github.com/jane").status).toBe("warn");
  });
});

describe("ATS: section headings", () => {
  it("passes with all four standard headings, in any common style", () => {
    const text = "Jane\nWORK EXPERIENCE\nstuff\nEducation:\nstuff\nTechnical Skills\nstuff\n## Projects\nstuff";
    expect(checkSections(text).status).toBe("pass");
  });
  it("warns when one is missing", () => {
    const c = checkSections("EXPERIENCE\nx\nEDUCATION\nx\nSKILLS\nx");
    expect(c).toMatchObject({ status: "warn", details: ["Projects"] });
  });
  it("fails when two or more are missing", () => {
    expect(checkSections("EXPERIENCE\nx\nSome text").status).toBe("fail");
  });
  it("does not count a heading word inside a sentence", () => {
    expect(checkSections("I have experience with education software and many skills in projects of all sizes").status).toBe("fail");
  });
});

describe("ATS: length", () => {
  it("counts words, ignoring stray bullet symbols", () => {
    expect(countWords("• Built  a thing\n- and • more")).toBe(5);
  });
  it("passes 350–900 words on 1–2 pages", () => {
    expect(checkLength(words(500), 1).status).toBe("pass");
  });
  it("warns when short or long", () => {
    expect(checkLength(words(300), 1).status).toBe("warn");
    expect(checkLength(words(1000), 2).status).toBe("warn");
  });
  it("warns at 3 pages even with a normal word count", () => {
    expect(checkLength(words(600), 3).status).toBe("warn");
  });
  it("fails when far too short or too long", () => {
    expect(checkLength(words(120), 1).status).toBe("fail");
    expect(checkLength(words(1500), 3).status).toBe("fail");
    expect(checkLength(words(600), 4).status).toBe("fail");
  });
  it("estimates pages when the count is unknown (DOCX)", () => {
    expect(checkLength(words(600)).reason).toMatch(/about 2 pages/);
    expect(checkLength(words(600), 1).reason).not.toMatch(/about/);
  });
});

describe("ATS: action verbs", () => {
  it("recognises action verbs and rejects weak openers", () => {
    expect(startsWithActionVerb("Built a checkout flow")).toBe(true);
    expect(startsWithActionVerb("Led, then scaled, the team")).toBe(true);
    expect(startsWithActionVerb("Responsible for code reviews")).toBe(false);
    expect(startsWithActionVerb("Worked on the dashboard")).toBe(false);
    expect(startsWithActionVerb("Helped migrate the codebase")).toBe(false);
    expect(startsWithActionVerb("The dashboard was rebuilt")).toBe(false);
  });
  it("only reads bullet lines with at least three words", () => {
    expect(bulletLines("• Built a thing\n- React\nPlain line\n* Shipped the app")).toEqual(["Built a thing", "Shipped the app"]);
  });
  it("skips titled project bullets but keeps sentences that contain a colon later", () => {
    expect(bulletLines("• TaskFlow: a Kanban board with React\n• Built three tools: a CLI, an API and a UI")).toEqual(["Built three tools: a CLI, an API and a UI"]);
  });
  it("passes when ≥80% start with action verbs", () => {
    const t = ["• Built a thing here", "• Led the team well", "• Reduced costs by 20%", "• Shipped the app fast", "• Worked on the docs"].join("\n");
    expect(checkActionVerbs(t)).toMatchObject({ status: "pass", details: ["Worked on the docs"] });
  });
  it("warns between 50% and 80%", () => {
    const t = ["• Built a thing here", "• Led the team well", "• Responsible for the docs", "• Worked on tests"].join("\n");
    expect(checkActionVerbs(t).status).toBe("warn");
  });
  it("fails below 50% and lists the weak bullets", () => {
    const t = ["• Responsible for builds", "• Worked on tests", "• Helped the team", "• Built the thing here"].join("\n");
    const c = checkActionVerbs(t);
    expect(c.status).toBe("fail");
    expect(c.details).toHaveLength(3);
  });
  it("warns when there are no bullets at all", () => {
    expect(checkActionVerbs("I built things. I led teams.").reason).toMatch(/No bullet points/);
  });
});

describe("ATS: date format", () => {
  it("detects each format", () => {
    const f = findDateFormats("Jan 2020 – March 2021, 04/2019, 2018-06, 2015 - 2017");
    expect([...f.keys()].sort()).toEqual(["MM/YYYY", "Mon YYYY", "Month YYYY", "YYYY", "YYYY-MM"]);
  });
  it("does not count a full month name as the short form too", () => {
    expect([...findDateFormats("January 2020 – March 2021").keys()]).toEqual(["Month YYYY"]);
  });
  it("ignores lone years outside a range", () => {
    expect(findDateFormats("B.E. Computer Engineering, University of Pune, 2021").size).toBe(0);
  });
  it("passes with one format", () => {
    expect(checkDateFormat("Jan 2020 – Mar 2021\nApr 2021 – Present").status).toBe("pass");
    expect(checkDateFormat("2019 to 2021\n2021 to present").status).toBe("pass");
  });
  it("warns with two formats and fails with three", () => {
    expect(checkDateFormat("Jan 2020 – Mar 2021\n04/2019 – 12/2019").status).toBe("warn");
    const c = checkDateFormat("Jan 2020 – Mar 2021\n04/2019 – 12/2019\n2016-01 – 2017-05");
    expect(c.status).toBe("fail");
    expect(c.details).toHaveLength(3);
  });
  it("warns when no dates are found", () => {
    expect(checkDateFormat("No dates here").status).toBe("warn");
  });
});

describe("ATS: tables and columns", () => {
  it("passes a single-column resume, even with a pipe-separated contact line", () => {
    expect(checkLayout(SAMPLE_RESUME.replace("·", "|"))).toMatchObject({ status: "pass" });
  });
  it("flags box-drawing characters", () => {
    expect(checkLayout("Skills │ Level\nReact │ Expert").status).toBe("warn");
  });
  it("flags pipe table rows after the header", () => {
    const t = ["a", "b", "c", "d", "e", "React | 3 yrs | Expert", "Node | 2 yrs | Good", "SQL | 1 yr | Basic"].join("\n");
    expect(checkLayout(t).details?.[0]).toMatch(/table rows/);
  });
  it("flags section headings merged on one line (two columns)", () => {
    expect(checkLayout("EXPERIENCE SKILLS\nBuilt things React").details?.[0]).toMatch(/share a line/);
  });
  it("flags text shattered into fragments, and fails with two signals", () => {
    const frag = Array.from({ length: 30 }, (_, i) => (i % 3 ? `Word${i}` : `A longer line of real text ${i}`)).join("\n");
    expect(checkLayout(frag).status).toBe("warn");
    expect(checkLayout(`EXPERIENCE EDUCATION\n${frag}`).status).toBe("fail");
  });
});

describe("ATS: full report", () => {
  it("runs every check on the sample resume", () => {
    const report = runAtsChecks(SAMPLE_RESUME, 1);
    expect(report.checks.map((c) => c.id)).toEqual(["email", "phone", "linkedin", "sections", "length", "action-verbs", "date-format", "layout"]);
    const byId = Object.fromEntries(report.checks.map((c) => [c.id, c.status]));
    expect(byId).toMatchObject({ email: "pass", phone: "warn", linkedin: "warn", sections: "pass", "date-format": "pass", layout: "pass" });
    expect(report.summary.total).toBe(8);
    expect(report.summary.pass + report.summary.warn + report.summary.fail).toBe(8);
    for (const c of report.checks) {
      expect(c.reason.length).toBeGreaterThan(0);
      expect(c.fix.length).toBeGreaterThan(0);
    }
  });
  it("summarises with a weighted score", () => {
    const s = summarise([
      { id: "email", category: "Contact", label: "", status: "pass", reason: "", fix: "" },
      { id: "phone", category: "Contact", label: "", status: "warn", reason: "", fix: "" },
      { id: "linkedin", category: "Contact", label: "", status: "fail", reason: "", fix: "" },
      { id: "layout", category: "Formatting", label: "", status: "pass", reason: "", fix: "" },
    ]);
    expect(s).toEqual({ pass: 2, warn: 1, fail: 1, total: 4, score: 63 });
  });
});
