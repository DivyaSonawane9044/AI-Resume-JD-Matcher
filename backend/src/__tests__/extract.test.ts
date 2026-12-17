import { describe, expect, it } from "vitest";
import { extractResumeText, normaliseText, sniffFileKind } from "../services/extract.service.js";
import { SAMPLE_RESUME } from "../data/samples.js";
import { makeDocx } from "./helpers/makeDocx.js";
import { makePdf } from "./helpers/makePdf.js";

const lines = SAMPLE_RESUME.split("\n").filter(Boolean);

describe("resume text extraction", () => {
  it("detects file types by content, not by name", () => {
    expect(sniffFileKind(makePdf(["hello"]))).toBe("pdf");
    expect(sniffFileKind(makeDocx(["hello"]))).toBe("docx");
    expect(sniffFileKind(Buffer.from("MZ\x90\x00 executable"))).toBeNull();
    expect(sniffFileKind(Buffer.from("PK\x03\x04 a zip that is not a word file"))).toBeNull();
  });

  it("extracts text from a DOCX", async () => {
    const text = await extractResumeText(makeDocx(lines));
    expect(text).toContain("Aarav Mehta");
    expect(text).toContain("Built a React and TypeScript checkout flow");
  });

  it("extracts text from a PDF and strips page markers", async () => {
    const text = await extractResumeText(makePdf(lines));
    expect(text).toContain("Full stack developer with 3 years");
    expect(text).not.toMatch(/-- \d+ of \d+ --/);
  });

  it("rejects files with almost no text (e.g. scanned images)", async () => {
    await expect(extractResumeText(makeDocx(["Jane Doe"]))).rejects.toThrow(/almost no text/);
  });

  it("normalises whitespace", () => {
    expect(normaliseText("a\r\n\r\n\r\n\r\nb\t\t c  d")).toBe("a\n\nb c d");
  });
});
