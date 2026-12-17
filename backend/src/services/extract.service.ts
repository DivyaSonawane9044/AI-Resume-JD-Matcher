import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import { AppError } from "../utils/AppError.js";

export const MAX_RESUME_CHARS = 15_000;

export type ResumeKind = "pdf" | "docx";

/**
 * Detect the real file type from its first bytes. The browser-supplied mimetype and
 * extension are only hints; a renamed .exe must not reach the parsers.
 */
export function sniffFileKind(buf: Buffer): ResumeKind | null {
  if (buf.subarray(0, 5).toString("latin1") === "%PDF-") return "pdf";
  // DOCX is a ZIP container ("PK\x03\x04") holding word/document.xml
  if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) {
    return buf.includes("word/") ? "docx" : null;
  }
  return null;
}

export function normaliseText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[\t\f\v ]+/g, " ")
    .replace(/[ ]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .split("\n")
    .map((l) => l.trim())
    .join("\n")
    .trim();
}

export async function extractResumeText(buf: Buffer): Promise<string> {
  return (await extractResume(buf)).text;
}

/** Text plus the page count (known for PDFs; DOCX has no fixed pages, so null). */
export async function extractResume(buf: Buffer): Promise<{ text: string; pages: number | null }> {
  const kind = sniffFileKind(buf);
  if (!kind) throw AppError.badRequest("That file isn't a valid PDF or DOCX. Please upload your resume as PDF or DOCX.");

  let text: string;
  let pages: number | null = null;
  try {
    if (kind === "pdf") {
      const parser = new PDFParse({ data: new Uint8Array(buf) });
      try {
        const result = await parser.getText();
        text = result.text;
        pages = result.total || null;
      } finally {
        await parser.destroy();
      }
    } else {
      text = (await mammoth.extractRawText({ buffer: buf })).value;
    }
  } catch {
    throw AppError.badRequest("We couldn't read that file. It may be corrupted or password-protected.");
  }

  text = normaliseText(text);
  // pdf-parse adds "-- 1 of 2 --" page markers
  text = text.replace(/^-- \d+ of \d+ --$/gm, "").trim();

  if (text.length < 150) {
    throw AppError.badRequest(
      "We found almost no text in this resume. If it's a scanned image, export it as a text-based PDF or DOCX.",
    );
  }
  return { text: text.slice(0, MAX_RESUME_CHARS), pages };
}
