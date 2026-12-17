import { describe, expect, it } from "vitest";
import { clampNote, CONNECTION_NOTE_MAX, outreachAiSchema } from "../../schemas/career/kit.schema.js";
import { fitSummary, mockOutreach, reviewOutreach } from "../../services/career/kit.service.js";

const resume = `Priya Sharma
Frontend developer
- Built a React dashboard used by 1,200 analysts with TypeScript and Redux
- Wrote unit tests with Jest for the checkout flow`;
const jd = "We need a Frontend Engineer with React, TypeScript, GraphQL and Docker experience to build product UI for our analytics platform.";

describe("application kit guards", () => {
  it("keeps connection notes within LinkedIn's 300 characters at a sentence or word boundary", () => {
    expect(clampNote("Short note.")).toBe("Short note.");
    const long = `${"I build React apps. ".repeat(20)}Thanks!`;
    const out = clampNote(long);
    expect(out.length).toBeLessThanOrEqual(CONNECTION_NOTE_MAX);
    expect(out.endsWith(".")).toBe(true);
    const words = clampNote("word ".repeat(100).trim());
    expect(words.length).toBeLessThanOrEqual(CONNECTION_NOTE_MAX);
    expect(words.endsWith("…")).toBe(true);
    // The AI schema clamps rather than rejecting a slightly long note.
    const parsed = outreachAiSchema.parse({ connectionNote: "x ".repeat(400), coldEmail: { subject: "Hello", body: "y".repeat(100) } });
    expect(parsed.connectionNote.length).toBeLessThanOrEqual(CONNECTION_NOTE_MAX);
  });

  it("mock outreach only uses resume facts and placeholders", () => {
    const msg = mockOutreach({ resume, jd, company: "Nimbus", role: "Frontend Engineer" });
    expect(msg.connectionNote.length).toBeLessThanOrEqual(CONNECTION_NOTE_MAX);
    expect(msg.connectionNote).toContain("Frontend Engineer");
    expect(msg.connectionNote).toContain("Priya Sharma");
    expect(msg.coldEmail.body).toContain("Hi [Name]");
    expect(reviewOutreach(msg, resume, "Nimbus Frontend Engineer")).toEqual([]);
    // GraphQL / Docker are in the JD only: the mock never claims them.
    expect(msg.connectionNote + msg.coldEmail.body).not.toMatch(/GraphQL|Docker/);
  });

  it("flags invented numbers and skills in AI outreach", () => {
    const notes = reviewOutreach(
      { connectionNote: "Hi [Name], I led a team of 12 engineers using Kubernetes.", coldEmail: { subject: "Hi", body: "I improved load time by 40%. I know React well." } },
      resume,
      "Nimbus Frontend Engineer",
    );
    expect(notes.map((n) => n.part)).toEqual(["connectionNote", "coldEmail"]);
    expect(notes[0]!.notes.join(" ")).toMatch(/12/);
    expect(notes[0]!.notes.join(" ")).toMatch(/Kubernetes/);
    expect(notes[1]!.notes.join(" ")).toMatch(/40/);
  });

  it("fit summary lists matched and missing skills from the JD", () => {
    const fit = fitSummary(resume, jd);
    expect(fit.matched).toEqual(expect.arrayContaining(["React", "TypeScript"]));
    expect(fit.missing).toEqual(expect.arrayContaining(["GraphQL", "Docker"]));
    expect(fit.note).toMatch(/mentions \d+ of the \d+ skills/);
  });
});
