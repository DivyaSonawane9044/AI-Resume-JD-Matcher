import { useMemo, useState } from "react";
import { Camera, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { EmptyState } from "../ui/EmptyState";
import { ResumeThumbnail } from "./ResumePreview";
import { cn } from "../../lib/cn";
import { LAYOUT_LABELS, TEMPLATES, TEMPLATE_CATEGORIES, type TemplateCategory } from "../../lib/resume/templates";
import { placeholderSections } from "../../lib/resume/sections";
import type { ResumeSection } from "../../types/resume";

type Filter = "all" | TemplateCategory;

/** Filterable gallery. Picking a template starts a new resume from the profile with it. */
export function TemplateGallery({
  sampleSections,
  photoUrl,
  onPick,
  pendingId,
}: {
  sampleSections?: ResumeSection[];
  photoUrl?: string | null;
  onPick: (templateId: string) => void;
  pendingId?: string | null;
}) {
  const [category, setCategory] = useState<Filter>("all");
  const [atsOnly, setAtsOnly] = useState(false);
  const [photoOnly, setPhotoOnly] = useState(false);
  const sections = useMemo(() => sampleSections ?? placeholderSections(), [sampleSections]);
  const list = TEMPLATES.filter((t) => (category === "all" || t.category === category) && (!atsOnly || t.atsSafe) && (!photoOnly || t.supportsPhoto));

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
          {(["all", ...TEMPLATE_CATEGORIES] as Filter[]).map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm transition-colors",
                category === c ? "border-transparent bg-accent-soft font-medium text-accent-text" : "border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg",
              )}
            >
              {c === "all" ? "All" : c}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="inline-flex cursor-pointer items-center gap-2 text-fg">
            <input type="checkbox" checked={atsOnly} onChange={(e) => setAtsOnly(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
            ATS-safe only
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-fg">
            <input type="checkbox" checked={photoOnly} onChange={(e) => setPhotoOnly(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
            Has photo
          </label>
        </div>
      </div>

      {!list.length ? (
        <EmptyState title="No templates match" description="Try another category or clear a filter." action={<Button variant="secondary" onClick={() => { setCategory("all"); setAtsOnly(false); setPhotoOnly(false); }}>Clear filters</Button>} />
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-label="Templates">
          {list.map((t) => (
            <li key={t.id} className="flex flex-col rounded-card border border-border bg-surface p-4 shadow-card">
              <div className="flex justify-center rounded-lg bg-surface-2 p-3">
                <ResumeThumbnail
                  width={230}
                  photoUrl={photoUrl}
                  resume={{ templateId: t.id, theme: { accent: t.theme.accent, font: t.theme.font, fontScale: 1, spacing: "normal", pageMode: "one", paperSize: "a4" }, photo: { show: t.supportsPhoto, shape: "circle" }, sections }}
                />
              </div>
              <div className="mt-4 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-fg">{t.name}</h3>
                  <Badge>{t.category}</Badge>
                </div>
                <p className="mt-1 text-sm text-fg-muted">{t.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge tone={t.atsSafe ? "success" : "warning"}>
                    {t.atsSafe ? <ShieldCheck className="h-3 w-3" aria-hidden /> : <ShieldAlert className="h-3 w-3" aria-hidden />}
                    {t.atsSafe ? "ATS-safe" : "Not ATS-safe"}
                  </Badge>
                  <Badge>{LAYOUT_LABELS[t.layout]}</Badge>
                  {t.supportsPhoto && (
                    <Badge>
                      <Camera className="h-3 w-3" aria-hidden /> Photo
                    </Badge>
                  )}
                </div>
              </div>
              <Button className="mt-4 w-full" variant="secondary" loading={pendingId === t.id} disabled={!!pendingId} onClick={() => onPick(t.id)} aria-label={`Use ${t.name}`}>
                Use this template
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
