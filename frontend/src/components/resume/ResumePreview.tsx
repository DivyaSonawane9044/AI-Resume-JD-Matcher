import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle } from "lucide-react";
import { ResumeDocument } from "./ResumeDocument";
import { PAGE_PX, type DocumentResume } from "../../lib/resume/templates";
import { cn } from "../../lib/cn";

function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ width: el.offsetWidth, height: el.offsetHeight });
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/**
 * Live A4/Letter preview: the document is rendered at its real pixel size and scaled to the column
 * width. One-page mode marks where the page ends (and warns when content runs past it); multi-page
 * mode shows where each page breaks.
 */
export function ResumePreview({ resume, photoUrl, className }: { resume: DocumentResume; photoUrl?: string | null; className?: string }) {
  const [boxRef, box] = useElementSize<HTMLDivElement>();
  const [docRef, doc] = useElementSize<HTMLElement>();
  const page = PAGE_PX[resume.theme.paperSize] ?? PAGE_PX.a4;
  const scale = box.width ? Math.min(1.2, box.width / page.width) : 0.6;
  const docHeight = Math.max(doc.height, page.height);
  const pages = Math.max(1, Math.ceil((doc.height - 2) / page.height));
  const overflow = resume.theme.pageMode === "one" && doc.height > page.height + 2;

  return (
    <div className={cn("w-full", className)}>
      {overflow && (
        <p role="status" className="mb-3 flex items-start gap-2 rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          Your content runs past one page. Tighten the spacing, reduce the font size, hide a section or switch to multi-page.
        </p>
      )}
      <div ref={boxRef} className="w-full">
        <div className="relative mx-auto overflow-hidden rounded-md bg-white shadow-pop ring-1 ring-border" style={{ width: page.width * scale, height: docHeight * scale }}>
          <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `scale(${scale})`, width: page.width }}>
            <ResumeDocument ref={docRef} resume={resume} photoUrl={photoUrl} />
            {Array.from({ length: resume.theme.pageMode === "one" ? (overflow ? 1 : 0) : pages - 1 }, (_, i) => (
              <div key={i} className="rpreview-page-line" data-kind={resume.theme.pageMode === "one" ? "end" : "break"} style={{ top: page.height * (i + 1) }} aria-hidden>
                <span>{resume.theme.pageMode === "one" ? "End of page 1" : `Page ${i + 2}`}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-fg-subtle">
        {resume.theme.paperSize === "a4" ? "A4" : "US Letter"} · {resume.theme.pageMode === "one" ? "one page" : `${pages} page${pages === 1 ? "" : "s"}`}
      </p>
    </div>
  );
}

/** A small, non-interactive live render of a resume (cards, template gallery). */
export function ResumeThumbnail({ resume, photoUrl, width = 220, className }: { resume: DocumentResume; photoUrl?: string | null; width?: number; className?: string }) {
  const page = PAGE_PX[resume.theme.paperSize] ?? PAGE_PX.a4;
  const scale = width / page.width;
  return (
    <div
      className={cn("pointer-events-none relative select-none overflow-hidden rounded-md bg-white ring-1 ring-border", className)}
      style={{ width, height: page.height * scale }}
      aria-hidden
      inert
    >
      <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `scale(${scale})`, width: page.width }}>
        <ResumeDocument resume={resume} photoUrl={photoUrl} links={false} />
      </div>
    </div>
  );
}

/**
 * Full-size copy of the document appended to <body> for window.print(). The print stylesheet hides
 * every other child of <body>, so "Save as PDF" produces just the resume.
 */
export function PrintPortal({ resume, photoUrl }: { resume: DocumentResume; photoUrl?: string | null }) {
  const [el] = useState(() => {
    const div = document.createElement("div");
    div.className = "rprint";
    return div;
  });
  useEffect(() => {
    document.body.append(el);
    return () => el.remove();
  }, [el]);
  return createPortal(<ResumeDocument resume={resume} photoUrl={photoUrl} />, el);
}
