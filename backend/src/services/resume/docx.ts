/**
 * DOCX export with the `docx` package. Deliberately plain and ATS-friendly: one column, real
 * headings, real bullet lists, no tables or text boxes, dates right-aligned with a tab stop.
 * The photo is included only when the template supports photos and the user switched it on.
 */
import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  LevelFormat,
  Packer,
  Paragraph,
  TabStopType,
  TextRun,
  type ParagraphChild,
} from "docx";
import type { EntryItem, FontFamily, ResumeSection, ResumeTheme } from "../../schemas/resume.schema.js";
import { contactParts, displayUrl, entryHasContent, formatRange, visibleSections } from "./render.js";
import { templateMeta } from "./templates.js";

const FONT_NAMES: Record<FontFamily, string> = {
  inter: "Calibri",
  helvetica: "Arial",
  calibri: "Calibri",
  georgia: "Georgia",
  garamond: "Garamond",
  times: "Times New Roman",
  verdana: "Verdana",
  trebuchet: "Trebuchet MS",
};

/** Page sizes in twentieths of a point. */
const PAGE = { a4: { width: 11906, height: 16838 }, letter: { width: 12240, height: 15840 } } as const;
const MARGIN = 1008; // 0.7 inch
const SPACING = { compact: 0.7, normal: 1, relaxed: 1.35 } as const;

export type DocxInput = {
  title: string;
  templateId: string;
  theme: ResumeTheme;
  photo: { show: boolean; shape: string };
  sections: ResumeSection[];
};

/** data:image/png;base64,… → docx image input (WebP is not supported by Word, so it is skipped). */
export function photoForDocx(dataUrl: string | null | undefined): { type: "png" | "jpg"; data: Buffer } | null {
  const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl ?? "");
  if (!m) return null;
  return { type: m[1] === "png" ? "png" : "jpg", data: Buffer.from(m[2]!, "base64") };
}

export function includesPhoto(r: Pick<DocxInput, "templateId" | "photo">, profilePhoto: string | null | undefined) {
  return templateMeta(r.templateId).supportsPhoto && r.photo.show && !!photoForDocx(profilePhoto);
}

export async function buildResumeDocx(r: DocxInput, profilePhoto: string | null | undefined): Promise<Buffer> {
  const accent = r.theme.accent.replace("#", "").toUpperCase();
  const font = FONT_NAMES[r.theme.font] ?? "Calibri";
  const base = Math.round(21 * r.theme.fontScale); // half-points: 10.5pt at scale 1
  const gap = SPACING[r.theme.spacing] ?? 1;
  const page = PAGE[r.theme.paperSize] ?? PAGE.a4;
  const rightTab = page.width - MARGIN * 2;
  const children: Paragraph[] = [];

  const photo = includesPhoto(r, profilePhoto) ? photoForDocx(profilePhoto) : null;

  const heading = (title: string) =>
    new Paragraph({
      keepNext: true,
      spacing: { before: Math.round(220 * gap), after: Math.round(80 * gap) },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: accent, space: 2 } },
      children: [new TextRun({ text: title.toUpperCase(), bold: true, color: accent, size: base + 3, characterSpacing: 10 })],
    });

  const entryParagraphs = (e: EntryItem, isProject: boolean) => {
    const out: Paragraph[] = [];
    const range = formatRange(e);
    const first: ParagraphChild[] = [];
    if (e.title) first.push(new TextRun({ text: e.title, bold: true }));
    if (e.subtitle) first.push(new TextRun({ text: `${e.title ? ", " : ""}${e.subtitle}` }));
    if (e.location) first.push(new TextRun({ text: `${e.title || e.subtitle ? ", " : ""}${e.location}`, color: "555555" }));
    if (range) first.push(new TextRun({ text: `\t${range}`, color: "555555" }));
    if (first.length)
      out.push(new Paragraph({ keepNext: true, spacing: { before: Math.round(100 * gap) }, tabStops: [{ type: TabStopType.RIGHT, position: rightTab }], children: first }));
    if (e.url) out.push(new Paragraph({ keepNext: true, children: [new TextRun({ text: displayUrl(e.url), color: accent })] }));
    if (e.tags.length) out.push(new Paragraph({ children: [new TextRun({ text: `${isProject ? "Tech" : "Keywords"}: `, bold: true }), new TextRun(e.tags.join(", "))] }));
    if (e.description) out.push(new Paragraph({ spacing: { after: Math.round(40 * gap) }, children: [new TextRun(e.description)] }));
    for (const b of e.bullets.filter(Boolean)) out.push(new Paragraph({ numbering: { reference: "resume-bullets", level: 0 }, spacing: { after: Math.round(30 * gap) }, children: [new TextRun(b)] }));
    return out;
  };

  for (const s of visibleSections(r)) {
    switch (s.type) {
      case "header": {
        const h = s.items[0]!;
        if (photo)
          children.push(
            new Paragraph({
              children: [new ImageRun({ type: photo.type, data: photo.data, transformation: { width: 88, height: 88 }, altText: { name: "Photo", description: `Photo of ${h.fullName}`, title: "Photo" } })],
            }),
          );
        if (h.fullName) children.push(new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: h.fullName, bold: true, size: base + 22, color: accent })] }));
        const contact = contactParts(h);
        if (contact.length) children.push(new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: contact.join("  |  "), color: "444444" })] }));
        break;
      }
      case "headline":
        for (const t of s.items.filter((t) => t.text)) children.push(new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: t.text, bold: true, size: base + 3 })] }));
        break;
      case "summary":
        children.push(heading(s.title));
        for (const t of s.items.filter((t) => t.text)) children.push(new Paragraph({ children: [new TextRun(t.text)] }));
        break;
      case "skills":
        children.push(heading(s.title));
        for (const g of s.items.filter((g) => g.skills.length))
          children.push(new Paragraph({ spacing: { after: 40 }, children: [...(g.label ? [new TextRun({ text: `${g.label}: `, bold: true })] : []), new TextRun(g.skills.join(", "))] }));
        break;
      default:
        children.push(heading(s.title));
        for (const e of s.items.filter(entryHasContent)) children.push(...entryParagraphs(e, s.type === "projects"));
    }
  }

  const doc = new Document({
    title: r.title,
    creator: "ResumeMatch AI",
    styles: { default: { document: { run: { font, size: base }, paragraph: { spacing: { line: Math.round(252 * Math.max(gap, 0.9)) } } } } },
    numbering: {
      config: [
        {
          reference: "resume-bullets",
          levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 240 } } } }],
        },
      ],
    },
    sections: [{ properties: { page: { size: page, margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN } } }, children }],
  });
  return Packer.toBuffer(doc);
}
